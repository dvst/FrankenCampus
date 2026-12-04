import { describe, expect, it } from "vitest";
import {
  NO_SESSION_MESSAGE,
  VOTE_FAILED_MESSAGE,
  persistVote,
  toggledState,
  type VoteClient,
} from "./vote";

type Err = { code?: string; message: string } | null;

// In-memory stand-in for the votes table.
function fakeClient(opts: { session: boolean; error?: Err }) {
  const calls: string[] = [];
  const error = opts.error ?? null;
  const client: VoteClient = {
    auth: {
      getUser: async () => ({
        data: { user: opts.session ? { id: "u1" } : null },
      }),
    },
    from: () => ({
      insert: async (row) => {
        calls.push(`insert ${row.user_id}/${row.creature_id}`);
        return { error };
      },
      delete: () => ({
        eq: (c1, v1) => ({
          eq: async (c2, v2) => {
            calls.push(`delete ${c1}=${v1} ${c2}=${v2}`);
            return { error };
          },
        }),
      }),
    }),
  };
  return { client, calls };
}

describe("toggledState", () => {
  it("adds a vote when not voted", () => {
    expect(toggledState({ count: 2, voted: false })).toEqual({ count: 3, voted: true });
  });
  it("removes a vote when voted, never below zero", () => {
    expect(toggledState({ count: 1, voted: true })).toEqual({ count: 0, voted: false });
    expect(toggledState({ count: 0, voted: true })).toEqual({ count: 0, voted: false });
  });
  it("is reversible", () => {
    const s = { count: 4, voted: false };
    expect(toggledState(toggledState(s))).toEqual(s);
  });
});

describe("persistVote", () => {
  it("inserts when not voted", async () => {
    const { client, calls } = fakeClient({ session: true });
    expect(await persistVote(client, "c1", false)).toEqual({ ok: true });
    expect(calls).toEqual(["insert u1/c1"]);
  });
  it("deletes when voted", async () => {
    const { client, calls } = fakeClient({ session: true });
    expect(await persistVote(client, "c1", true)).toEqual({ ok: true });
    expect(calls).toEqual(["delete creature_id=c1 user_id=u1"]);
  });
  it("refuses without a session and writes nothing", async () => {
    const { client, calls } = fakeClient({ session: false });
    expect(await persistVote(client, "c1", false)).toEqual({
      ok: false,
      code: "no_session",
      messageKey: NO_SESSION_MESSAGE,
    });
    expect(calls).toEqual([]);
  });
  it("returns a short error on failure", async () => {
    const { client } = fakeClient({ session: true, error: { message: "boom" } });
    expect(await persistVote(client, "c1", false)).toEqual({
      ok: false,
      code: "vote_failed",
      messageKey: VOTE_FAILED_MESSAGE,
    });
  });
  it("treats a duplicate insert as success", async () => {
    const { client } = fakeClient({
      session: true,
      error: { code: "23505", message: "dup" },
    });
    expect(await persistVote(client, "c1", false)).toEqual({ ok: true });
  });
});
