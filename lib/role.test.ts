import { describe, expect, it } from "vitest";
import {
  checkAuthorOf,
  resolveRole,
  resolveViewer,
  stitchAccess,
  type AuthorCheckClient,
  type RoleClient,
  type Viewer,
} from "./role";

// Requirement 4.4: the role comes from association_authors on the server.

type Opts = {
  claims?: { sub?: string; is_anonymous?: boolean } | null;
  rows?: { association_id?: unknown }[];
  queryError?: string;
  throws?: boolean;
};

// In-memory stand-in for the auth claims and the association_authors table.
function fakeClient(opts: Opts) {
  const queries: string[] = [];
  const client: RoleClient = {
    auth: {
      getClaims: async () => {
        if (opts.throws) throw new Error("network down");
        return {
          data: opts.claims ? { claims: opts.claims } : null,
          error: null,
        };
      },
    },
    from: (table) => ({
      select: (columns) => ({
        eq: async (column, value) => {
          queries.push(`${table}.${columns} ${column}=${value}`);
          return {
            data: opts.queryError ? null : (opts.rows ?? []),
            error: opts.queryError ? { message: opts.queryError } : null,
          };
        },
      }),
    }),
  };
  return { client, queries };
}

function silenced<T>(fn: () => Promise<T>): Promise<T> {
  const original = console.error;
  console.error = () => {};
  return fn().finally(() => {
    console.error = original;
  });
}

describe("resolveViewer / resolveRole", () => {
  it("is author with the user's associations when there are membership rows", async () => {
    const { client, queries } = fakeClient({
      claims: { sub: "u1", is_anonymous: false },
      rows: [{ association_id: "ghoul" }, { association_id: "i2crypt" }],
    });
    expect(await resolveViewer(client)).toEqual({
      role: "author",
      associationIds: ["ghoul", "i2crypt"],
    });
    expect(await resolveRole(client)).toBe("author");
    expect(queries[0]).toBe("association_authors.association_id user_id=u1");
  });

  it("is student when the user has no membership", async () => {
    const { client } = fakeClient({ claims: { sub: "u1" }, rows: [] });
    expect(await resolveViewer(client)).toEqual({
      role: "student",
      associationIds: [],
    });
  });

  it("ignores malformed rows", async () => {
    const { client } = fakeClient({
      claims: { sub: "u1" },
      rows: [{ association_id: null }, {}],
    });
    expect(await resolveRole(client)).toBe("student");
  });

  it("is student without a session and skips the query", async () => {
    const { client, queries } = fakeClient({ claims: null });
    expect(await resolveRole(client)).toBe("student");
    expect(queries).toEqual([]);
  });

  it("is student for anonymous users and skips the query", async () => {
    const { client, queries } = fakeClient({
      claims: { sub: "anon", is_anonymous: true },
    });
    expect(await resolveRole(client)).toBe("student");
    expect(queries).toEqual([]);
  });

  it("falls back to student when the query or auth fails", async () => {
    await silenced(async () => {
      const failedQuery = fakeClient({ claims: { sub: "u1" }, queryError: "boom" });
      expect(await resolveRole(failedQuery.client)).toBe("student");
      const thrown = fakeClient({ throws: true });
      expect(await resolveRole(thrown.client)).toBe("student");
    });
  });
});

describe("stitchAccess", () => {
  const student: Viewer = { role: "student", associationIds: [] };
  const author: Viewer = { role: "author", associationIds: ["ghoul", "isa"] };
  const voted = { status: "voted" as const, associationIds: ["ghoul", "i2crypt"] };

  it("offers nothing while the creature does not take responses", () => {
    for (const status of ["proposed", "alive"] as const) {
      expect(stitchAccess(author, { ...voted, status })).toEqual({ kind: "none" });
      expect(stitchAccess(student, { ...voted, status })).toEqual({ kind: "none" });
    }
  });

  it("denies students", () => {
    expect(stitchAccess(student, voted)).toEqual({ kind: "denied", reason: "student" });
  });

  it("allows authors only for their own associations in the creature", () => {
    expect(stitchAccess(author, voted)).toEqual({
      kind: "allowed",
      associationIds: ["ghoul"],
    });
    expect(
      stitchAccess(author, { status: "stitching", associationIds: ["i2crypt"] }),
    ).toEqual({ kind: "denied", reason: "other_association" });
  });
});

type CheckOpts = {
  user?: { id: string; is_anonymous?: boolean } | null;
  memberOf?: string[];
  queryError?: string;
  throws?: boolean;
};

function fakeCheckClient(opts: CheckOpts) {
  const queries: string[] = [];
  const client: AuthorCheckClient = {
    auth: {
      getUser: async () => {
        if (opts.throws) throw new Error("network down");
        return { data: { user: opts.user ?? null }, error: null };
      },
    },
    from: (table) => ({
      select: (columns) => ({
        eq: (c1, userId) => ({
          eq: (c2, associationId) => ({
            limit: async (count) => {
              queries.push(
                `${table}.${columns} ${c1}=${userId} ${c2}=${associationId} limit ${count}`,
              );
              const hit = (opts.memberOf ?? []).includes(associationId);
              return {
                data: opts.queryError ? null : hit ? [{ association_id: associationId }] : [],
                error: opts.queryError ? { message: opts.queryError } : null,
              };
            },
          }),
        }),
      }),
    }),
  };
  return { client, queries };
}

describe("checkAuthorOf", () => {
  it("passes for an author of that association", async () => {
    const { client, queries } = fakeCheckClient({
      user: { id: "u1" },
      memberOf: ["ghoul"],
    });
    expect(await checkAuthorOf(client, "ghoul")).toEqual({ ok: true, userId: "u1" });
    expect(queries).toEqual([
      "association_authors.association_id user_id=u1 association_id=ghoul limit 1",
    ]);
  });

  it("refuses an author of a different association", async () => {
    const { client } = fakeCheckClient({ user: { id: "u1" }, memberOf: ["ghoul"] });
    expect(await checkAuthorOf(client, "isa")).toEqual({ ok: false, code: "not_author" });
  });

  it("refuses anonymous or missing users without querying", async () => {
    for (const user of [null, { id: "anon", is_anonymous: true }]) {
      const { client, queries } = fakeCheckClient({ user, memberOf: ["ghoul"] });
      expect(await checkAuthorOf(client, "ghoul")).toEqual({
        ok: false,
        code: "no_session",
      });
      expect(queries).toEqual([]);
    }
  });

  it("fails closed when the lookup fails", async () => {
    await silenced(async () => {
      const failed = fakeCheckClient({ user: { id: "u1" }, queryError: "boom" });
      expect(await checkAuthorOf(failed.client, "ghoul")).toEqual({
        ok: false,
        code: "check_failed",
      });
      const thrown = fakeCheckClient({ throws: true });
      expect(await checkAuthorOf(thrown.client, "ghoul")).toEqual({
        ok: false,
        code: "check_failed",
      });
    });
  });
});
