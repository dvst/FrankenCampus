import { describe, expect, it } from "vitest";
import type { CommentClient } from "./comments";
import { COMMENT_ERRORS } from "./comments";
import { STITCH_ERROR_KEYS } from "./respond";
import type { PairAnswer } from "./decision";
import {
  persistDecision,
  type CreatureDecisionState,
  type DecisionDeps,
} from "./decision-write";
import type { RespondClient } from "./respond";
import type { CreatureStatus } from "./types";

// Phase 8, requirement 8.4: the server re-checks the persona, the pair and
// the stage for every Accept / Decline, and posts the note only on Accept.

type Opts = {
  memberOf?: string[];
  status?: CreatureStatus;
  pair?: string[];
  missing?: boolean;
  nextStepError?: { code?: string; message: string };
};

function setup(opts: Opts = {}) {
  const calls: string[] = [];
  let status: CreatureStatus = opts.status ?? "voted";
  const pair = opts.pair ?? ["ghoul", "isa"];
  let answers: PairAnswer[] = pair.map((associationId) => ({ associationId, state: "pending" }));

  const respond: RespondClient = {
    auth: { getUser: async () => ({ data: { user: { id: "u1" } }, error: null }) },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: (_c, associationId) => ({
            limit: async () => ({
              data: (opts.memberOf ?? []).includes(associationId)
                ? [{ association_id: associationId }]
                : [],
              error: null,
            }),
          }),
        }),
      }),
    }),
    rpc: async (fn, args) => {
      calls.push(`${fn} ${args.association_id} ${args.decision}`);
      // What the database does after the write (one accept: stitching).
      answers = answers.map((a) =>
        a.associationId === args.association_id ? { ...a, state: args.decision } : a,
      );
      status = args.decision === "accepted" ? "stitching" : "voted";
      return { error: null };
    },
  };

  const comments = {
    auth: {
      getUser: async () => ({ data: { user: { id: "u1" } } }),
      signInAnonymously: async () => ({ data: { session: {} }, error: null }),
    },
    rpc: async (fn: string, args?: Record<string, unknown>) => {
      calls.push(`${fn} ${String(args?.p_association)} ${String(args?.p_body)}`);
      return { data: null, error: opts.nextStepError ?? null };
    },
    from: () => ({ insert: async () => ({ error: null }) }),
  } as unknown as CommentClient;

  const deps: DecisionDeps = {
    respond,
    comments,
    loadState: async (): Promise<CreatureDecisionState | null> =>
      opts.missing ? null : { status, associationIds: pair, answers },
  };
  return { deps, calls };
}

const accept = { creatureId: "c1", associationId: "ghoul", decision: "accepted" };

describe("persistDecision rejections (nothing is written)", () => {
  it("refuses a persona that is not an author of that association", async () => {
    for (const memberOf of [[], ["isa"], ["fang-finance"]]) {
      const { deps, calls } = setup({ memberOf });
      expect(await persistDecision(deps, accept)).toEqual({
        ok: false,
        code: "not_author",
        messageKey: STITCH_ERROR_KEYS.not_author,
      });
      expect(calls).toEqual([]);
    }
  });

  it("refuses an association that is not part of the creature's pair", async () => {
    const { deps, calls } = setup({ memberOf: ["fang-finance"] });
    const result = await persistDecision(deps, { ...accept, associationId: "fang-finance" });
    expect(result).toMatchObject({ ok: false, code: "not_author" });
    expect(calls).toEqual([]);
  });

  it("refuses Proposed and Alive creatures, and missing ones", async () => {
    for (const opts of [{ status: "proposed" }, { status: "alive" }, { missing: true }] as Opts[]) {
      const { deps, calls } = setup({ memberOf: ["ghoul"], ...opts });
      expect(await persistDecision(deps, accept)).toMatchObject({ ok: false, code: "not_open" });
      expect(calls).toEqual([]);
    }
  });

  it("refuses bad input and an invalid note before writing", async () => {
    const { deps, calls } = setup({ memberOf: ["ghoul"] });
    expect(await persistDecision(deps, { ...accept, decision: "maybe" })).toMatchObject({
      code: "invalid_input",
    });
    expect(await persistDecision(deps, { ...accept, note: "ok" })).toEqual({
      ok: false,
      code: "note_invalid",
      messageKey: COMMENT_ERRORS.invalid_input,
      messageVars: { min: 3, max: 500 },
    });
    expect(calls).toEqual([]);
  });
});

describe("persistDecision writes", () => {
  it("accepts, posts the note as a next step and returns the fresh view", async () => {
    const { deps, calls } = setup({ memberOf: ["ghoul"] });
    const result = await persistDecision(deps, { ...accept, note: "  Kick-off on Friday " });
    expect(calls).toEqual([
      "respond_to_creature ghoul accepted",
      "post_next_step ghoul Kick-off on Friday",
    ]);
    expect(result).toEqual({
      ok: true,
      notePosted: true,
      view: {
        status: "stitching",
        answers: [
          { associationId: "ghoul", state: "accepted" },
          { associationId: "isa", state: "pending" },
        ],
      },
    });
  });

  it("never posts the note on Decline", async () => {
    const { deps, calls } = setup({ memberOf: ["ghoul"], status: "stitching" });
    const result = await persistDecision(deps, {
      ...accept,
      decision: "declined",
      note: "This should not be posted",
    });
    expect(calls).toEqual(["respond_to_creature ghoul declined"]);
    expect(result).toMatchObject({ ok: true, notePosted: false, view: { status: "voted" } });
  });

  it("keeps the saved answer and reports when only the note fails", async () => {
    const { deps } = setup({
      memberOf: ["ghoul"],
      nextStepError: { code: "XX000", message: "boom" },
    });
    expect(await persistDecision(deps, { ...accept, note: "Plan the kick-off" })).toMatchObject({
      ok: true,
      notePosted: false,
      noteError: "decision.noteFailed",
    });
  });
});
