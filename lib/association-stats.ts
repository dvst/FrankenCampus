// Numbers of the association profile page (Phase 8, requirement 12). Pure and
// client-safe: the server loads one row per creature of the association in a
// single call (lib/association-stats-queries.ts, association_activity()) and
// everything below is computed from those rows, never one query per creature.
//
//   - broughtToLife: share of the association's creatures that reached Alive,
//     plus the count per status for the segmented bar;
//   - activitySeries: creature events (proposed, voted, stitching, alive) in
//     the last 8 weeks or months, and the change against the 8 before;
//   - answerHealth: this association's accepted and declined answers and the
//     average time from Voted to its answer.
// Weeks start on Monday and every bucket is in UTC, so a cached page shows
// the same buckets on every server.
import type { AnswerState } from "./decision";
import type { CreatureStatus } from "./types";

export type ActivityRow = {
  creatureId: string;
  status: CreatureStatus;
  /** ISO timestamps; null when unknown. */
  createdAt: string;
  votedAt: string | null;
  stitchingAt: string | null;
  aliveAt: string | null;
  /** This association's answer, if any. */
  decision: "accepted" | "declined" | null;
  answeredAt: string | null;
  /** Answer state of every association of the creature's pair. */
  answers: Record<string, AnswerState>;
};

/**
 * "timeline": rows come from association_activity() with every timestamp.
 * "basic": the function is missing (migration 20250101000021 not run); rows
 * only have the status and creation time, and no answers are known.
 */
export type ActivitySource = "timeline" | "basic";

export const EVENT_KINDS = ["alive", "stitching", "voted", "proposed"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export type Granularity = "week" | "month";

/** Columns of the chart, and the length of the period it is compared with. */
export const ACTIVITY_BUCKETS = 8;

export type ActivityBucket = {
  /** Start of the bucket, ISO (UTC midnight of a Monday, or the 1st). */
  start: string;
  counts: Record<EventKind, number>;
  total: number;
};

export type ActivitySeries = {
  granularity: Granularity;
  buckets: ActivityBucket[];
  /** Events in the shown buckets. */
  total: number;
  /** Events in the 8 buckets before them. */
  previousTotal: number;
  /** Rounded % change against the previous period; null when it had none. */
  changePct: number | null;
};

export type BroughtToLife = {
  total: number;
  alive: number;
  /** Rounded share of creatures that reached Alive, 0 to 100. */
  pct: number;
  byStatus: Record<CreatureStatus, number>;
};

export type AnswerHealth = {
  accepted: number;
  declined: number;
  /** Average time from Voted to this association's answer, in ms. */
  averageAnswerMs: number | null;
};

export type AssociationStats = {
  source: ActivitySource;
  broughtToLife: BroughtToLife;
  week: ActivitySeries;
  month: ActivitySeries;
  health: AnswerHealth;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function time(iso: string | null): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

function emptyCounts(): Record<EventKind, number> {
  return { alive: 0, stitching: 0, voted: 0, proposed: 0 };
}

/** Start (UTC) of the week (Monday) or month that contains `ms`. */
export function bucketStart(ms: number, granularity: Granularity): number {
  const d = new Date(ms);
  if (granularity === "month") return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  const fromMonday = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - fromMonday);
}

/** Start of the bucket `offset` buckets after the one starting at `start`. */
export function shiftBucket(start: number, granularity: Granularity, offset: number): number {
  if (granularity === "week") return start + offset * 7 * DAY_MS;
  const d = new Date(start);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1);
}

/**
 * Every event of one creature, one dot each: Proposed when it was created,
 * then Voted, Stitching and Alive when it reached them. In "basic" mode
 * only the creation time is known, so the creature counts once, in the
 * colour of its current status.
 */
export function creatureEvents(
  row: ActivityRow,
  source: ActivitySource,
): { kind: EventKind; at: number }[] {
  const created = time(row.createdAt);
  if (source === "basic") return created === null ? [] : [{ kind: row.status, at: created }];
  const events: { kind: EventKind; at: number }[] = [];
  if (created !== null) events.push({ kind: "proposed", at: created });
  const reached: [EventKind, string | null][] = [
    ["voted", row.status === "proposed" ? null : row.votedAt],
    ["stitching", row.stitchingAt],
    ["alive", row.status === "alive" ? row.aliveAt : null],
  ];
  for (const [kind, iso] of reached) {
    const at = time(iso);
    if (at !== null) events.push({ kind, at });
  }
  return events;
}

/** Rounded % change; null when the previous period had no events. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/**
 * Events per bucket for the last 8 weeks or months, the current one last,
 * and the change against the 8 buckets before them.
 */
export function activitySeries(
  rows: readonly ActivityRow[],
  granularity: Granularity,
  now: number,
  source: ActivitySource = "timeline",
): ActivitySeries {
  const last = bucketStart(now, granularity);
  const first = shiftBucket(last, granularity, -(ACTIVITY_BUCKETS - 1));
  const previousFirst = shiftBucket(first, granularity, -ACTIVITY_BUCKETS);
  const end = shiftBucket(last, granularity, 1);
  const starts = Array.from({ length: ACTIVITY_BUCKETS }, (_, i) =>
    shiftBucket(first, granularity, i),
  );
  const buckets: ActivityBucket[] = starts.map((s) => ({
    start: new Date(s).toISOString(),
    counts: emptyCounts(),
    total: 0,
  }));
  const index = new Map(starts.map((s, i) => [s, i]));
  let previousTotal = 0;
  for (const row of rows) {
    for (const event of creatureEvents(row, source)) {
      if (event.at >= end || event.at < previousFirst) continue;
      if (event.at < first) {
        previousTotal += 1;
        continue;
      }
      const bucket = buckets[index.get(bucketStart(event.at, granularity)) ?? -1];
      if (!bucket) continue;
      bucket.counts[event.kind] += 1;
      bucket.total += 1;
    }
  }
  const total = buckets.reduce((sum, b) => sum + b.total, 0);
  return { granularity, buckets, total, previousTotal, changePct: percentChange(total, previousTotal) };
}

/** Requirement 12.1: "Brought to life", the share of creatures that reached Alive. */
export function broughtToLife(rows: readonly ActivityRow[]): BroughtToLife {
  const byStatus: Record<CreatureStatus, number> = { alive: 0, stitching: 0, voted: 0, proposed: 0 };
  for (const row of rows) byStatus[row.status] += 1;
  const total = rows.length;
  const alive = byStatus.alive;
  return { total, alive, pct: total === 0 ? 0 : Math.round((alive / total) * 100), byStatus };
}

/**
 * Requirement 12.1 "Health": this association's answers and the average time
 * from Voted (or creation, when the Voted time is unknown) to the answer.
 */
export function answerHealth(rows: readonly ActivityRow[]): AnswerHealth {
  let accepted = 0;
  let declined = 0;
  let waitSum = 0;
  let waitCount = 0;
  for (const row of rows) {
    if (row.decision === "accepted") accepted += 1;
    else if (row.decision === "declined") declined += 1;
    else continue;
    const answered = time(row.answeredAt);
    const from = time(row.votedAt) ?? time(row.createdAt);
    if (answered === null || from === null) continue;
    waitSum += Math.max(0, answered - from);
    waitCount += 1;
  }
  return {
    accepted,
    declined,
    averageAnswerMs: waitCount === 0 ? null : Math.round(waitSum / waitCount),
  };
}

/** Every number of the page; `now` defaults to the time of the request. */
export function associationStats(
  rows: readonly ActivityRow[],
  source: ActivitySource,
  now: number = Date.now(),
): AssociationStats {
  return {
    source,
    broughtToLife: broughtToLife(rows),
    week: activitySeries(rows, "week", now, source),
    month: activitySeries(rows, "month", now, source),
    health: answerHealth(rows),
  };
}

/** Creatures that wait for this association's answer: Voted or Stitching, not answered. */
export function waitingForAnswer(
  rows: readonly ActivityRow[],
  associationId: string,
): ActivityRow[] {
  return rows.filter(
    (row) =>
      (row.status === "voted" || row.status === "stitching") &&
      row.decision === null &&
      (row.answers[associationId] ?? "pending") === "pending",
  );
}

/** Duration in the largest sensible unit: minutes under 1 h, hours under 2 days, else days. */
export function durationParts(ms: number): { unit: "minutes" | "hours" | "days"; count: number } {
  const minutes = Math.max(0, Math.round(ms / 60000));
  if (minutes < 60) return { unit: "minutes", count: Math.max(1, minutes) };
  const hours = Math.round(ms / 3600000);
  if (hours < 48) return { unit: "hours", count: hours };
  return { unit: "days", count: Math.round(ms / DAY_MS) };
}

const STATUSES: readonly CreatureStatus[] = ["proposed", "voted", "stitching", "alive"];
const ANSWER_STATES: readonly AnswerState[] = ["accepted", "declined", "pending"];

function str(v: unknown): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}

/** Rows of association_activity(); malformed rows are dropped. */
export function parseActivityRows(data: unknown): ActivityRow[] {
  if (!Array.isArray(data)) return [];
  const rows: ActivityRow[] = [];
  for (const raw of data) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const creatureId = str(r.creature_id);
    const createdAt = str(r.created_at);
    const status = r.status as CreatureStatus;
    if (!creatureId || !createdAt || !STATUSES.includes(status)) continue;
    const answers: Record<string, AnswerState> = {};
    if (r.answers && typeof r.answers === "object" && !Array.isArray(r.answers)) {
      for (const [id, state] of Object.entries(r.answers as Record<string, unknown>)) {
        if (ANSWER_STATES.includes(state as AnswerState)) answers[id] = state as AnswerState;
      }
    }
    const decision =
      r.decision === "accepted" || r.decision === "declined" ? r.decision : null;
    rows.push({
      creatureId,
      status,
      createdAt,
      votedAt: str(r.voted_at),
      stitchingAt: str(r.stitching_at),
      aliveAt: str(r.alive_at),
      decision,
      answeredAt: decision ? str(r.answered_at) : null,
      answers,
    });
  }
  return rows;
}

/** Rows of the fallback read (id, status, created_at) used before the migration. */
export function parseBasicRows(data: unknown): ActivityRow[] {
  if (!Array.isArray(data)) return [];
  const rows: ActivityRow[] = [];
  for (const raw of data) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const creatureId = str(r.id);
    const createdAt = str(r.created_at);
    const status = r.status as CreatureStatus;
    if (!creatureId || !createdAt || !STATUSES.includes(status)) continue;
    rows.push({
      creatureId,
      status,
      createdAt,
      votedAt: null,
      stitchingAt: null,
      aliveAt: null,
      decision: null,
      answeredAt: null,
      answers: {},
    });
  }
  return rows;
}
