import { describe, expect, it } from "vitest";
import {
  activitySeries,
  answerHealth,
  associationStats,
  bucketStart,
  broughtToLife,
  creatureEvents,
  durationParts,
  parseActivityRows,
  parseBasicRows,
  percentChange,
  waitingForAnswer,
  type ActivityRow,
} from "./association-stats";

// Phase 8, requirement 12: score, weekly buckets, change against the previous
// period, average answer time and accepted vs declined, from one row per creature.

const HOUR = 3600000;
const DAY = 24 * HOUR;
// Wednesday 2026-11-18 12:00 UTC; its week starts Monday 2026-11-16.
const NOW = Date.UTC(2026, 10, 18, 12);

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function row(partial: Partial<ActivityRow> & { creatureId: string }): ActivityRow {
  return {
    status: "proposed",
    createdAt: iso(NOW - DAY),
    votedAt: null,
    stitchingAt: null,
    aliveAt: null,
    decision: null,
    answeredAt: null,
    answers: {},
    ...partial,
  };
}

describe("bucketStart", () => {
  it("starts weeks on Monday and months on the 1st, in UTC", () => {
    expect(iso(bucketStart(NOW, "week"))).toBe("2026-11-16T00:00:00.000Z");
    expect(iso(bucketStart(Date.UTC(2026, 10, 16, 0, 0, 1), "week"))).toBe("2026-11-16T00:00:00.000Z");
    // Sunday belongs to the week that started the Monday before.
    expect(iso(bucketStart(Date.UTC(2026, 10, 22, 23), "week"))).toBe("2026-11-16T00:00:00.000Z");
    expect(iso(bucketStart(NOW, "month"))).toBe("2026-11-01T00:00:00.000Z");
  });
});

describe("broughtToLife", () => {
  it("is the rounded share of creatures that reached Alive", () => {
    const rows = [
      row({ creatureId: "a", status: "alive" }),
      row({ creatureId: "b", status: "stitching" }),
      row({ creatureId: "c", status: "proposed" }),
    ];
    const score = broughtToLife(rows);
    expect(score).toMatchObject({ total: 3, alive: 1, pct: 33 });
    expect(score.byStatus).toEqual({ alive: 1, stitching: 1, voted: 0, proposed: 1 });
  });

  it("is 0 % with no creatures", () => {
    expect(broughtToLife([])).toMatchObject({ total: 0, alive: 0, pct: 0 });
  });
});

describe("creatureEvents", () => {
  it("gives one event per stage reached", () => {
    const alive = row({
      creatureId: "a",
      status: "alive",
      createdAt: iso(NOW - 10 * DAY),
      votedAt: iso(NOW - 9 * DAY),
      stitchingAt: iso(NOW - 8 * DAY),
      aliveAt: iso(NOW - 7 * DAY),
    });
    expect(creatureEvents(alive, "timeline").map((e) => e.kind)).toEqual([
      "proposed",
      "voted",
      "stitching",
      "alive",
    ]);
  });

  it("ignores a Voted time on a creature that fell back to Proposed", () => {
    const back = row({ creatureId: "b", status: "proposed", votedAt: iso(NOW - DAY) });
    expect(creatureEvents(back, "timeline").map((e) => e.kind)).toEqual(["proposed"]);
  });

  it("counts each creature once, in its current status, without the timeline", () => {
    const r = row({ creatureId: "c", status: "alive" });
    expect(creatureEvents(r, "basic")).toEqual([{ kind: "alive", at: Date.parse(r.createdAt) }]);
  });
});

describe("activitySeries", () => {
  it("puts events in 8 weekly buckets, the current week last", () => {
    const rows = [
      // This week: proposed + voted.
      row({
        creatureId: "a",
        status: "voted",
        createdAt: iso(NOW - HOUR),
        votedAt: iso(NOW - 30 * 60000),
      }),
      // Two weeks ago: proposed; this week: stitching.
      row({
        creatureId: "b",
        status: "stitching",
        createdAt: iso(NOW - 14 * DAY),
        votedAt: iso(NOW - 14 * DAY + HOUR),
        stitchingAt: iso(NOW - 2 * HOUR),
      }),
      // Ten weeks ago: previous period only.
      row({ creatureId: "c", createdAt: iso(NOW - 70 * DAY) }),
      // Twenty weeks ago: outside both periods.
      row({ creatureId: "d", createdAt: iso(NOW - 140 * DAY) }),
    ];
    const series = activitySeries(rows, "week", NOW);
    expect(series.buckets).toHaveLength(8);
    expect(series.buckets[7].start).toBe("2026-11-16T00:00:00.000Z");
    expect(series.buckets[0].start).toBe("2026-09-28T00:00:00.000Z");
    expect(series.buckets[7].counts).toEqual({ alive: 0, stitching: 1, voted: 1, proposed: 1 });
    expect(series.buckets[7].total).toBe(3);
    // Two weeks ago: b's proposed and voted.
    expect(series.buckets[5].counts).toEqual({ alive: 0, stitching: 0, voted: 1, proposed: 1 });
    expect(series.total).toBe(5);
    expect(series.previousTotal).toBe(1);
    expect(series.changePct).toBe(400);
  });

  it("uses calendar months for the month view", () => {
    const rows = [
      row({ creatureId: "a", createdAt: iso(Date.UTC(2026, 10, 2)) }),
      row({ creatureId: "b", createdAt: iso(Date.UTC(2026, 3, 30)) }),
      row({ creatureId: "c", createdAt: iso(Date.UTC(2026, 2, 31)) }),
    ];
    const series = activitySeries(rows, "month", NOW);
    expect(series.buckets[0].start).toBe("2026-04-01T00:00:00.000Z");
    expect(series.buckets[7].start).toBe("2026-11-01T00:00:00.000Z");
    expect(series.buckets[0].total).toBe(1);
    expect(series.buckets[7].total).toBe(1);
    expect(series.total).toBe(2);
    expect(series.previousTotal).toBe(1);
    expect(series.changePct).toBe(100);
  });

  it("has no change figure when the previous period was empty", () => {
    expect(activitySeries([row({ creatureId: "a" })], "week", NOW).changePct).toBeNull();
    expect(activitySeries([], "week", NOW)).toMatchObject({ total: 0, previousTotal: 0, changePct: null });
  });
});

describe("percentChange", () => {
  it("rounds and handles drops and an empty previous period", () => {
    expect(percentChange(3, 2)).toBe(50);
    expect(percentChange(1, 3)).toBe(-67);
    expect(percentChange(0, 4)).toBe(-100);
    expect(percentChange(5, 0)).toBeNull();
  });
});

describe("answerHealth", () => {
  it("counts accepted and declined and averages the time from Voted to the answer", () => {
    const rows = [
      row({
        creatureId: "a",
        status: "stitching",
        votedAt: iso(NOW - 10 * HOUR),
        decision: "accepted",
        answeredAt: iso(NOW - 8 * HOUR),
      }),
      row({
        creatureId: "b",
        status: "voted",
        votedAt: iso(NOW - 10 * HOUR),
        decision: "declined",
        answeredAt: iso(NOW - 6 * HOUR),
      }),
      // Waiting: not counted.
      row({ creatureId: "c", status: "voted", votedAt: iso(NOW - HOUR) }),
    ];
    expect(answerHealth(rows)).toEqual({ accepted: 1, declined: 1, averageAnswerMs: 3 * HOUR });
  });

  it("falls back to the creation time and never counts negative waits", () => {
    const rows = [
      row({
        creatureId: "a",
        status: "alive",
        createdAt: iso(NOW - 4 * HOUR),
        decision: "accepted",
        answeredAt: iso(NOW - 2 * HOUR),
      }),
      row({
        creatureId: "b",
        status: "stitching",
        votedAt: iso(NOW),
        decision: "accepted",
        answeredAt: iso(NOW - HOUR),
      }),
    ];
    expect(answerHealth(rows)).toEqual({ accepted: 2, declined: 0, averageAnswerMs: HOUR });
  });

  it("has no average without answers", () => {
    expect(answerHealth([row({ creatureId: "a" })])).toEqual({
      accepted: 0,
      declined: 0,
      averageAnswerMs: null,
    });
  });
});

describe("waitingForAnswer", () => {
  it("lists Voted and Stitching creatures this association has not answered", () => {
    const rows = [
      row({ creatureId: "v", status: "voted", answers: { me: "pending", other: "pending" } }),
      row({ creatureId: "s", status: "stitching", answers: { me: "pending", other: "accepted" } }),
      row({ creatureId: "done", status: "stitching", decision: "accepted", answers: { me: "accepted" } }),
      row({ creatureId: "p", status: "proposed" }),
      row({ creatureId: "a", status: "alive", answers: { me: "accepted" } }),
    ];
    expect(waitingForAnswer(rows, "me").map((r) => r.creatureId)).toEqual(["v", "s"]);
  });
});

describe("durationParts", () => {
  it("picks minutes, hours or days", () => {
    expect(durationParts(10 * 1000)).toEqual({ unit: "minutes", count: 1 });
    expect(durationParts(45 * 60000)).toEqual({ unit: "minutes", count: 45 });
    expect(durationParts(5 * HOUR)).toEqual({ unit: "hours", count: 5 });
    expect(durationParts(3 * DAY)).toEqual({ unit: "days", count: 3 });
  });
});

describe("parsing", () => {
  it("reads association_activity rows and drops malformed ones", () => {
    const rows = parseActivityRows([
      {
        creature_id: "a",
        status: "stitching",
        created_at: "2026-11-01T10:00:00Z",
        voted_at: "2026-11-02T10:00:00Z",
        stitching_at: "2026-11-03T10:00:00Z",
        alive_at: null,
        decision: "accepted",
        answered_at: "2026-11-03T10:00:00Z",
        answers: { ghoul: "accepted", "dead-bate": "pending", bad: "maybe" },
      },
      { creature_id: "b", status: "zombie", created_at: "2026-11-01T10:00:00Z" },
      null,
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      creatureId: "a",
      decision: "accepted",
      answers: { ghoul: "accepted", "dead-bate": "pending" },
    });
    expect(parseActivityRows("nope")).toEqual([]);
  });

  it("reads the basic fallback rows", () => {
    expect(
      parseBasicRows([{ id: "a", status: "voted", created_at: "2026-11-01T10:00:00Z" }]),
    ).toMatchObject([{ creatureId: "a", status: "voted", decision: null, answers: {} }]);
  });

  it("builds every number at once", () => {
    const stats = associationStats([row({ creatureId: "a", status: "alive" })], "basic", NOW);
    expect(stats.source).toBe("basic");
    expect(stats.broughtToLife.pct).toBe(100);
    expect(stats.week.buckets[7].counts.alive).toBe(1);
    expect(stats.month.total).toBe(1);
  });
});
