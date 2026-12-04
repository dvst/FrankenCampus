import { describe, expect, it, vi } from "vitest";
import { ALIAS_ADJECTIVES, ALIAS_MONSTERS, aliasFor, fnv1a } from "./alias";
import {
  COMMENT_ERRORS,
  persistComment,
  persistHide,
  persistNextStep,
  validateComment,
  type CommentClient,
} from "./comments";

function makeClient(opts: {
  user?: boolean;
  count?: number;
  insertError?: { code?: string; message: string } | null;
  rpcError?: { code?: string; message: string } | null;
}) {
  const insert = vi.fn(async () => ({ error: opts.insertError ?? null }));
  const rpc = vi.fn(async (fn: string) => ({
    data: fn === "recent_comment_count" ? (opts.count ?? 0) : null,
    error: fn === "recent_comment_count" ? null : (opts.rpcError ?? null),
  }));
  const client: CommentClient = {
    auth: {
      getUser: async () => ({
        data: { user: opts.user === false ? null : { id: "u1" } },
      }),
      signInAnonymously: async () => ({ data: { session: {} }, error: null }),
    },
    rpc: rpc as unknown as CommentClient["rpc"],
    from: () => ({ insert }),
  };
  return { client, insert, rpc };
}

describe("aliasFor", () => {
  it("is deterministic and well formed", () => {
    const id = "6f1c2b7e-1111-4222-8333-944455556666";
    expect(aliasFor(id)).toBe(aliasFor(id));
    const m = /^(\w+) (\w+) #(\d{1,2})$/.exec(aliasFor(id));
    expect(m).not.toBeNull();
    expect(ALIAS_ADJECTIVES).toContain(m![1]);
    expect(ALIAS_MONSTERS).toContain(m![2]);
  });

  it("differs between users and never contains the id", () => {
    const aliases = new Set(
      Array.from({ length: 200 }, (_, i) => aliasFor(`user-${i}`)),
    );
    expect(aliases.size).toBeGreaterThan(150);
    expect(aliasFor("abc-123")).not.toContain("abc-123");
  });

  it("uses the 32-bit FNV-1a hash", () => {
    expect(fnv1a("")).toBe(0x811c9dc5);
    expect(fnv1a("a")).toBe(0xe40c292c);
  });
});

describe("validateComment", () => {
  it("trims and accepts 3 to 500 characters with an optional tag", () => {
    expect(validateComment("  nice  ", "idea")).toEqual({
      ok: true,
      body: "nice",
      tag: "idea",
    });
    expect(validateComment("abc", undefined)).toMatchObject({ ok: true, tag: null });
    expect(validateComment("a".repeat(500), null).ok).toBe(true);
  });

  it("rejects bad length, type and tag", () => {
    for (const body of ["ab", "  a ", "a".repeat(501), 42, null]) {
      expect(validateComment(body, null)).toEqual({ ok: false, code: "invalid_input" });
    }
    expect(validateComment("hello", "love")).toEqual({
      ok: false,
      code: "invalid_input",
    });
  });

  it("applies the lab word filter", () => {
    expect(validateComment("this is shit", null)).toEqual({
      ok: false,
      code: "blocked_word",
    });
    expect(validateComment("what a sh1t idea", null)).toMatchObject({
      code: "blocked_word",
    });
    expect(validateComment("great grape idea", null).ok).toBe(true);
  });
});

describe("persistComment", () => {
  it("inserts only creature, body and tag", async () => {
    const { client, insert } = makeClient({});
    const res = await persistComment(client, "c-1", "Love it", "like");
    expect(res).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledWith({
      creature_id: "c-1",
      body: "Love it",
      tag: "like",
    });
  });

  // Phase 8, requirement 7.1: the persona is recorded by the database trigger
  // (migration 20250101000017), never taken from the client.
  it("never sends persona fields, even when the client tries to smuggle them", async () => {
    const { client, insert } = makeClient({});
    expect(await persistComment(client, "c-1", "Plain words", null)).toEqual({ ok: true });
    const sent = (insert.mock.calls as unknown as [Record<string, unknown>][])[0][0];
    expect(Object.keys(sent).sort()).toEqual(["body", "creature_id", "tag"]);

    const smuggled = { persona_kind: "author", persona_association: "ghoul" };
    expect(await persistComment(client, "c-1", smuggled, null)).toMatchObject({
      code: "invalid_input",
    });
    expect(await persistComment(client, "c-1", "Plain words", smuggled)).toMatchObject({
      code: "invalid_input",
    });
    expect(await persistComment(client, smuggled, "Plain words", null)).toMatchObject({
      code: "invalid_input",
    });
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it("returns the friendly rate limit message at 5 recent comments", async () => {
    const { client, insert } = makeClient({ count: 5 });
    const res = await persistComment(client, "c-1", "Another one", null);
    expect(res).toEqual({
      ok: false,
      code: "rate_limited",
      messageKey: COMMENT_ERRORS.rate_limited,
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it("maps an RLS refusal on insert to the rate limit message", async () => {
    const { client } = makeClient({
      count: 4,
      insertError: { code: "42501", message: "violates row-level security" },
    });
    const res = await persistComment(client, "c-1", "Race", null);
    expect(res).toMatchObject({ ok: false, code: "rate_limited" });
  });

  it("does not touch the database for blocked or invalid input", async () => {
    const { client, insert, rpc } = makeClient({});
    expect(await persistComment(client, "c-1", "fuck", null)).toMatchObject({
      code: "blocked_word",
    });
    expect(await persistComment(client, "", "hello", null)).toMatchObject({
      code: "invalid_input",
    });
    expect(insert).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("persistNextStep and persistHide", () => {
  it("calls post_next_step with the checked body", async () => {
    const { client, rpc } = makeClient({});
    expect(await persistNextStep(client, "c-1", "am", " Meet Friday ")).toEqual({
      ok: true,
    });
    expect(rpc).toHaveBeenCalledWith("post_next_step", {
      p_creature: "c-1",
      p_association: "am",
      p_body: "Meet Friday",
    });
  });

  it("reports non-authors and unknown comments", async () => {
    const denied = makeClient({ rpcError: { code: "42501", message: "no" } });
    expect(await persistNextStep(denied.client, "c-1", "am", "Plan it")).toMatchObject({
      code: "not_author",
    });
    expect(
      await persistHide(denied.client, "6f1c2b7e-1111-4222-8333-944455556666"),
    ).toMatchObject({ code: "not_author" });
    const missing = makeClient({ rpcError: { code: "22023", message: "not_found" } });
    expect(
      await persistHide(missing.client, "6f1c2b7e-1111-4222-8333-944455556666"),
    ).toMatchObject({ code: "not_found" });
  });

  it("rejects a non-uuid comment id", async () => {
    const { client, rpc } = makeClient({});
    expect(await persistHide(client, "nope")).toMatchObject({ code: "invalid_input" });
    expect(rpc).not.toHaveBeenCalled();
  });
});
