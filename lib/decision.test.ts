import { describe, expect, it } from "vitest";
import { STITCH_ERROR_KEYS } from "./respond";
import {
  answersFromStatus,
  applyDecision,
  decisionAccess,
  parseAnswerRows,
  runDecision,
  type DecisionResult,
  type DecisionView,
} from "./decision";
import type { Viewer } from "./role";
import type { CreatureStatus } from "./types";

// Phase 8, requirement 8: who gets Accept / Decline on the creature page, and
// the optimistic view with its rollback.

const PAIR = ["ghoul", "isa"];
const student: Viewer = { role: "student", associationIds: [] };
const ghoulAuthor: Viewer = { role: "author", associationIds: ["ghoul"] };
const otherAuthor: Viewer = { role: "author", associationIds: ["fang-finance"] };

describe("decisionAccess (visibility matrix)", () => {
  it("gives buttons only to an author of the pair while Voted or Stitching", () => {
    for (const status of ["voted", "stitching"] as CreatureStatus[]) {
      expect(decisionAccess(ghoulAuthor, { status, pairIds: PAIR })).toEqual({
        show: true,
        eligibleIds: ["ghoul"],
      });
    }
  });

  it("shows the answers without buttons to students and other associations' authors", () => {
    for (const viewer of [student, otherAuthor]) {
      expect(decisionAccess(viewer, { status: "voted", pairIds: PAIR })).toEqual({
        show: true,
        eligibleIds: [],
      });
    }
  });

  it("has no buttons for Alive and shows nothing for Proposed", () => {
    expect(decisionAccess(ghoulAuthor, { status: "alive", pairIds: PAIR })).toEqual({
      show: true,
      eligibleIds: [],
    });
    expect(decisionAccess(ghoulAuthor, { status: "proposed", pairIds: PAIR })).toEqual({
      show: false,
      eligibleIds: [],
    });
  });
});

describe("parseAnswerRows / answersFromStatus", () => {
  it("orders by pair, defaults to pending and ignores unknown rows", () => {
    expect(
      parseAnswerRows(
        [
          { association_id: "isa", state: "declined" },
          { association_id: "other", state: "accepted" },
          { association_id: "ghoul", state: "weird" },
        ],
        PAIR,
      ),
    ).toEqual([
      { associationId: "ghoul", state: "pending" },
      { associationId: "isa", state: "declined" },
    ]);
    expect(parseAnswerRows(null, PAIR)).toBeNull();
  });

  it("derives both accepted for Alive, waiting otherwise", () => {
    expect(answersFromStatus("alive", PAIR).map((a) => a.state)).toEqual(["accepted", "accepted"]);
    expect(answersFromStatus("stitching", PAIR).map((a) => a.state)).toEqual(["pending", "pending"]);
  });
});

const voted: DecisionView = {
  status: "voted",
  answers: [
    { associationId: "ghoul", state: "pending" },
    { associationId: "isa", state: "pending" },
  ],
};

describe("applyDecision (same rules as recompute_creature_status)", () => {
  it("one accept stitches, the second makes it alive", () => {
    const one = applyDecision(voted, "ghoul", "accepted");
    expect(one.status).toBe("stitching");
    const both = applyDecision(one, "isa", "accepted");
    expect(both).toEqual({
      status: "alive",
      answers: [
        { associationId: "ghoul", state: "accepted" },
        { associationId: "isa", state: "accepted" },
      ],
    });
  });

  it("a decline goes back to Voted and clears the other acceptance", () => {
    const stitching = applyDecision(voted, "ghoul", "accepted");
    expect(applyDecision(stitching, "isa", "declined")).toEqual({
      status: "voted",
      answers: [
        { associationId: "ghoul", state: "pending" },
        { associationId: "isa", state: "declined" },
      ],
    });
  });

  it("changes nothing for closed stages or associations outside the pair", () => {
    const alive: DecisionView = { ...voted, status: "alive" };
    expect(applyDecision(alive, "ghoul", "declined")).toBe(alive);
    expect(applyDecision(voted, "fang-finance", "accepted")).toBe(voted);
  });
});

describe("runDecision (optimistic update, reconcile, rollback)", () => {
  const request = {
    creatureId: "c1",
    associationId: "ghoul",
    decision: "accepted" as const,
    note: null,
  };

  it("shows the answer at once, then the server's view", async () => {
    const applied: DecisionView[] = [];
    const server: DecisionView = { ...applyDecision(voted, "ghoul", "accepted") };
    const result = await runDecision(
      voted,
      request,
      async () => ({ ok: true, view: server, notePosted: false }),
      (v) => applied.push(v),
    );
    expect(result.ok).toBe(true);
    expect(applied).toEqual([applyDecision(voted, "ghoul", "accepted"), server]);
  });

  it("rolls back to the previous view when the server refuses or throws", async () => {
    const refused: DecisionResult = {
      ok: false,
      code: "not_author",
      messageKey: STITCH_ERROR_KEYS.not_author,
    };
    for (const send of [
      async () => refused,
      async (): Promise<DecisionResult> => {
        throw new Error("network");
      },
    ]) {
      const applied: DecisionView[] = [];
      const result = await runDecision(voted, request, send, (v) => applied.push(v));
      expect(result.ok).toBe(false);
      expect(applied[0].status).toBe("stitching");
      expect(applied.at(-1)).toBe(voted);
    }
  });
});
