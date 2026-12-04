import { beforeEach, describe, expect, it, vi } from "vitest";

// Phase 8 (req 6.2, 6.3): getPersona / getRole on the server, with the
// demo_personas lookup and its fallback to the Phase 7 role.

const state: {
  viewer: { role: "student" | "author"; associationIds: string[] };
  row: unknown;
  error: { message: string; code?: string } | null;
  personaQueries: number;
} = { viewer: { role: "student", associationIds: [] }, row: null, error: null, personaQueries: 0 };

vi.mock("server-only", () => ({}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: <T,>(fn: T) => fn,
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
// The persona labels follow the request's language; English here.
vi.mock("@/lib/i18n/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/lib/role", () => ({
  resolveViewer: async () => state.viewer,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: "u1" } }, error: null }) },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            state.personaQueries += 1;
            return { data: state.error ? null : state.row, error: state.error };
          },
        }),
      }),
    }),
  }),
}));

import { getPersona, getRole } from "./get-role";

describe("getPersona / getRole", () => {
  beforeEach(() => {
    state.viewer = { role: "student", associationIds: [] };
    state.row = null;
    state.error = null;
    state.personaQueries = 0;
  });

  it("exposes the student's degree from demo_personas", async () => {
    state.row = { kind: "student", degree_id: "computer-engineering", association_id: null };
    expect(await getPersona()).toMatchObject({
      kind: "student",
      degreeId: "computer-engineering",
      label: "Alex · CE student",
    });
    expect(await getRole()).toBe("student");
  });

  it("falls back to the Phase 7 Student when demo_personas is missing", async () => {
    state.error = { message: "Could not find the table", code: "PGRST205" };
    const persona = await getPersona();
    expect(persona).toMatchObject({ kind: "student", label: "Student" });
    expect(persona.degreeId).toBeUndefined();
  });

  it("derives the author role from association_authors without the persona query", async () => {
    state.viewer = { role: "author", associationIds: ["ghoul"] };
    expect(await getPersona()).toMatchObject({
      kind: "author",
      associationId: "ghoul",
      label: "GHOUL author",
    });
    expect(await getRole()).toBe("author");
    expect(state.personaQueries).toBe(0);
  });
});
