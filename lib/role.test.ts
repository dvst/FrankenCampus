import { describe, expect, it } from "vitest";
import { resolveRole, type RoleClient } from "./role";

// Requirement 4.4: the role comes from association_authors on the server.
type Opts = {
  claims?: { sub?: string; is_anonymous?: boolean } | null;
  rows?: unknown[];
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
        eq: (column, value) => ({
          limit: async (count) => {
            queries.push(`${table}.${columns} ${column}=${value} limit ${count}`);
            return {
              data: opts.queryError ? null : (opts.rows ?? []),
              error: opts.queryError ? { message: opts.queryError } : null,
            };
          },
        }),
      }),
    }),
  };
  return { client, queries };
}

describe("resolveRole", () => {
  it("is author when the user has a membership row", async () => {
    const { client, queries } = fakeClient({
      claims: { sub: "u1", is_anonymous: false },
      rows: [{ association_id: "ghoul" }],
    });
    expect(await resolveRole(client)).toBe("author");
    expect(queries).toEqual([
      "association_authors.association_id user_id=u1 limit 1",
    ]);
  });

  it("is student when the user has no membership", async () => {
    const { client } = fakeClient({ claims: { sub: "u1" }, rows: [] });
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
    const original = console.error;
    console.error = () => {};
    try {
      const failedQuery = fakeClient({ claims: { sub: "u1" }, queryError: "boom" });
      expect(await resolveRole(failedQuery.client)).toBe("student");
      const thrown = fakeClient({ throws: true });
      expect(await resolveRole(thrown.client)).toBe("student");
    } finally {
      console.error = original;
    }
  });
});
