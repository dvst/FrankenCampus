import { describe, expect, it } from "vitest";
import { STITCH_ERROR_KEYS } from "./respond";
import { persistResponse, type RespondClient } from "./respond";

// Requirement 4.4: the stitch write re-checks authorship on the server and
// returns { ok: false, code } instead of raw errors.

type Opts = {
  user?: { id: string; is_anonymous?: boolean } | null;
  memberOf?: string[];
  rpcError?: { code?: string; message: string };
};

function fakeClient(opts: Opts) {
  const rpcCalls: string[] = [];
  const client: RespondClient = {
    auth: {
      getUser: async () => ({ data: { user: opts.user ?? null }, error: null }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: (_column, associationId) => ({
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
      rpcCalls.push(`${fn} ${args.creature_id}/${args.association_id}/${args.decision}`);
      return { error: opts.rpcError ?? null };
    },
  };
  return { client, rpcCalls };
}

describe("persistResponse", () => {
  it("writes for an author of the association", async () => {
    const { client, rpcCalls } = fakeClient({ user: { id: "u1" }, memberOf: ["ghoul"] });
    expect(await persistResponse(client, "c1", "ghoul", "accepted")).toEqual({ ok: true });
    expect(rpcCalls).toEqual(["respond_to_creature c1/ghoul/accepted"]);
  });

  it("writes for an anonymous session acting as the association", async () => {
    const { client, rpcCalls } = fakeClient({
      user: { id: "a", is_anonymous: true },
      memberOf: ["ghoul"],
    });
    expect(await persistResponse(client, "c1", "ghoul", "declined")).toEqual({ ok: true });
    expect(rpcCalls).toEqual(["respond_to_creature c1/ghoul/declined"]);
  });

  it("refuses students and other associations' authors without writing", async () => {
    const anon = fakeClient({ user: { id: "a", is_anonymous: true } });
    expect(await persistResponse(anon.client, "c1", "ghoul", "accepted")).toEqual({
      ok: false,
      code: "not_author",
      messageKey: STITCH_ERROR_KEYS.not_author,
    });
    expect(anon.rpcCalls).toEqual([]);

    const other = fakeClient({ user: { id: "u1" }, memberOf: ["isa"] });
    expect(await persistResponse(other.client, "c1", "ghoul", "declined")).toEqual({
      ok: false,
      code: "not_author",
      messageKey: STITCH_ERROR_KEYS.not_author,
    });
    expect(other.rpcCalls).toEqual([]);
  });

  it("maps database errors to codes without exposing their text", async () => {
    const cases = [
      ["42501", "not_author"],
      ["22023", "not_open"],
      [undefined, "stitch_failed"],
    ] as const;
    for (const [dbCode, code] of cases) {
      const { client } = fakeClient({
        user: { id: "u1" },
        memberOf: ["ghoul"],
        rpcError: { code: dbCode, message: "raw database text" },
      });
      const result = await persistResponse(client, "c1", "ghoul", "accepted");
      expect(result).toEqual({ ok: false, code, messageKey: STITCH_ERROR_KEYS[code] });
    }
  });
});
