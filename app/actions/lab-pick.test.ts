import { beforeEach, describe, expect, it, vi } from "vitest";

// Phase 8, requirement 9.5, 9.7, 9.10: picking one suggestion publishes it
// once as a Proposed creature (model sets) or only shows it (demo sets, as in
// Phase 7), discards the other two, and never touches lab_attempts. Supabase
// is replaced by a small in-memory table that applies the same filters; its
// conditional update checks and sets in one step, like Postgres does under
// the row lock.

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({
  sets: [] as Row[],
  creatures: [] as Row[],
  links: { creature_degrees: [] as Row[], creature_associations: [] as Row[] },
  ops: [] as string[],
  missingTable: false,
  failLinks: false,
  userId: "user-1" as string | null,
}));
const updateTag = vi.hoisted(() => vi.fn());
// Phase 8 (req 5.3): the translation after the pick, instead of Bedrock.
const translate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/bedrock", () => ({ translateCreatureTexts: translate }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ updateTag, revalidateTag: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () =>
        db.userId
          ? { data: { user: { id: db.userId } }, error: null }
          : { data: { user: null }, error: { message: "no session" } },
    },
  }),
}));
vi.mock("@/lib/supabase/admin", () => {
  type Filter = { kind: "eq" | "is" | "gt"; column: string; value: unknown };
  const matches = (row: Row, filters: Filter[]) =>
    filters.every((f) =>
      f.kind === "gt"
        ? Date.parse(String(row[f.column])) > Date.parse(String(f.value))
        : row[f.column] === f.value,
    );
  const query = (table: string) => {
    const filters: Filter[] = [];
    let op: "select" | "insert" | "update" | "delete" = "select";
    let body: unknown;
    const run = async (): Promise<{ data: unknown; error: unknown }> => {
      if (table === "lab_suggestions") {
        if (db.missingTable) {
          return { data: null, error: { code: "PGRST205", message: "Could not find the table 'public.lab_suggestions' in the schema cache" } };
        }
        const hits = db.sets.filter((r) => matches(r, filters));
        if (op === "update") {
          for (const r of hits) Object.assign(r, body);
          return { data: hits[0] ? { id: hits[0].id } : null, error: null };
        }
        return { data: hits[0] ? { ...hits[0] } : null, error: null };
      }
      if (table === "creatures") {
        // Column defaults of migration 20250101000020.
        if (op === "insert") {
          db.creatures.push({ i18n: {}, i18n_attempts: 0, i18n_attempted_at: null, ...(body as Row) });
        }
        if (op === "delete") db.creatures = db.creatures.filter((r) => !matches(r, filters));
        if (op === "update") {
          const hits = db.creatures.filter((r) => matches(r, filters));
          for (const r of hits) Object.assign(r, body);
          return { data: hits[0] ? { id: hits[0].id } : null, error: null };
        }
        return { data: null, error: null };
      }
      if (table === "creature_degrees" || table === "creature_associations") {
        if (db.failLinks && table === "creature_associations") {
          return { data: null, error: { message: "pair rule" } };
        }
        const rows = Array.isArray(body) ? body : [body];
        db.links[table].push(...(rows as Row[]));
        return { data: null, error: null };
      }
      return { data: null, error: null };
    };
    const q: Record<string, unknown> = {
      select: () => q,
      eq: (column: string, value: unknown) => (filters.push({ kind: "eq", column, value }), q),
      is: (column: string, value: unknown) => (filters.push({ kind: "is", column, value }), q),
      gt: (column: string, value: unknown) => (filters.push({ kind: "gt", column, value }), q),
      insert: (rows: unknown) => ((op = "insert"), (body = rows), db.ops.push(`${table}.insert`), q),
      update: (patch: unknown) => ((op = "update"), (body = patch), db.ops.push(`${table}.update`), q),
      delete: () => ((op = "delete"), db.ops.push(`${table}.delete`), q),
      maybeSingle: () => run(),
      single: () => run(),
      then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => run().then(resolve, reject),
    };
    db.ops.push(`${table}.from`);
    return q;
  };
  return { createAdminClient: () => ({ from: query }) };
});

import { buildDemoSuggestions } from "@/lib/demo-suggestions";
import { SUGGESTION_PAYLOAD_VERSION } from "@/lib/lab-suggestions";
import { pickAction } from "./lab-pick";

const SET_ID = "8f14e45f-ceea-4e7a-9d3b-2f1c6a0b7e11";
const SUGGESTIONS = buildDemoSuggestions({ idea: "robots that help in court", degreeId: "law" });

function addSet(overrides: Row = {}): Row {
  const row: Row = {
    id: SET_ID,
    user_id: "user-1",
    locale: "en",
    idea: "robots that help in court",
    degree_id: "law",
    payload: { version: SUGGESTION_PAYLOAD_VERSION, source: "model", suggestions: SUGGESTIONS },
    created_at: new Date(Date.now() - 60_000).toISOString(),
    expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
    used_at: null,
    picked_index: null,
    ...overrides,
  };
  db.sets.push(row);
  return row;
}

beforeEach(() => {
  db.sets = [];
  db.creatures = [];
  db.links = { creature_degrees: [], creature_associations: [] };
  db.ops = [];
  db.missingTable = false;
  db.failLinks = false;
  db.userId = "user-1";
  updateTag.mockReset();
  translate.mockReset();
  translate.mockImplementation(async (texts: { title: string; summary: string; topic: string; contributions: { associationId: string }[] }) => ({
    title: `ES ${texts.title}`,
    summary: `ES ${texts.summary}`,
    topic: `ES ${texts.topic}`,
    contributions: texts.contributions.map((c) => ({ associationId: c.associationId, role: "rol" })),
  }));
});

const touchedAttempts = () => db.ops.some((o) => o.startsWith("lab_attempts."));

describe("pickAction", () => {
  it("publishes the picked suggestion as Proposed and discards the other two", async () => {
    const set = addSet();
    const res = await pickAction({ suggestionSetId: SET_ID, index: 1 });
    expect(res).toMatchObject({ ok: true, published: true });
    if (!res.ok || !res.published) return;
    expect(res.href).toBe(`/creatures/${res.creatureId}`);

    // Exactly one creature: the picked one, never the other two.
    expect(db.creatures).toHaveLength(1);
    const picked = SUGGESTIONS[1];
    expect(db.creatures[0]).toMatchObject({
      id: res.creatureId,
      title: picked.title,
      description: picked.summary,
      summary: picked.summary,
      topic: picked.topic,
      twist: picked.twist,
      from_your_idea: picked.fromYourIdea,
      status: "proposed",
    });
    expect(db.creatures.map((c) => c.title)).not.toContain(SUGGESTIONS[0].title);
    expect(db.creatures.map((c) => c.title)).not.toContain(SUGGESTIONS[2].title);
    expect(db.links.creature_degrees).toEqual([{ creature_id: res.creatureId, degree_id: "law" }]);
    expect(db.links.creature_associations.map((l) => l.association_id)).toEqual(picked.associationIds);

    // The set is recorded as used with the picked index.
    expect(set.picked_index).toBe(1);
    expect(typeof set.used_at).toBe("string");
    expect(updateTag).toHaveBeenCalledWith("creatures");
    // Picking is not an attempt (req 9.7).
    expect(touchedAttempts()).toBe(false);
  });

  it("publishes once when the same set is picked twice at the same time", async () => {
    addSet();
    const results = await Promise.all([
      pickAction({ suggestionSetId: SET_ID, index: 0 }),
      pickAction({ suggestionSetId: SET_ID, index: 2 }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([expect.objectContaining({ code: "already_used" })]);
    expect(db.creatures).toHaveLength(1);
  });

  it("refuses a second pick of a used set", async () => {
    addSet();
    await pickAction({ suggestionSetId: SET_ID, index: 0 });
    const again = await pickAction({ suggestionSetId: SET_ID, index: 1 });
    expect(again).toMatchObject({ ok: false, code: "already_used" });
    expect(db.creatures).toHaveLength(1);
  });

  it("only lets the owner pick", async () => {
    const set = addSet({ user_id: "user-2" });
    const res = await pickAction({ suggestionSetId: SET_ID, index: 0 });
    expect(res).toMatchObject({ ok: false, code: "not_owner" });
    expect(db.creatures).toHaveLength(0);
    expect(set.used_at).toBeNull();
  });

  it("refuses an expired set without recording a pick", async () => {
    const set = addSet({ expires_at: new Date(Date.now() - 1000).toISOString() });
    const res = await pickAction({ suggestionSetId: SET_ID, index: 0 });
    expect(res).toMatchObject({ ok: false, code: "expired" });
    expect(db.creatures).toHaveLength(0);
    expect(set.used_at).toBeNull();
    expect(set.picked_index).toBeNull();
  });

  it("refuses an index out of range and an unknown set", async () => {
    addSet();
    expect(await pickAction({ suggestionSetId: SET_ID, index: 3 })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(
      await pickAction({ suggestionSetId: "00000000-0000-4000-8000-000000000000", index: 0 }),
    ).toMatchObject({ ok: false, code: "not_found" });
    expect(db.creatures).toHaveLength(0);
  });

  it("needs a session", async () => {
    addSet();
    db.userId = null;
    expect(await pickAction({ suggestionSetId: SET_ID, index: 0 })).toMatchObject({
      ok: false,
      code: "no_session",
    });
  });

  it("answers not_available when the table is missing", async () => {
    db.missingTable = true;
    expect(await pickAction({ suggestionSetId: SET_ID, index: 0 })).toMatchObject({
      ok: false,
      code: "not_available",
    });
    expect(db.creatures).toHaveLength(0);
  });

  it("shows a demo pick without saving it, like Phase 7 demo creatures", async () => {
    const set = addSet({
      payload: { version: SUGGESTION_PAYLOAD_VERSION, source: "demo", suggestions: SUGGESTIONS },
    });
    const res = await pickAction({ suggestionSetId: SET_ID, index: 2 });
    expect(res).toMatchObject({ ok: true, published: false });
    if (!res.ok || res.published) return;
    expect(res.demo.title).toBe(SUGGESTIONS[2].title);
    expect(db.creatures).toHaveLength(0);
    expect(db.ops).not.toContain("creatures.insert");
    expect(updateTag).not.toHaveBeenCalled();
    // The pick is still recorded once, so the set cannot be picked again.
    expect(set.picked_index).toBe(2);
    expect(touchedAttempts()).toBe(false);
  });

  it("records no pick when publishing fails, so the student can retry", async () => {
    const set = addSet();
    db.failLinks = true;
    const res = await pickAction({ suggestionSetId: SET_ID, index: 0 });
    expect(res).toMatchObject({ ok: false, code: "failed" });
    // The creature row was rolled back and the claim released (req 9.10).
    expect(db.creatures).toHaveLength(0);
    expect(set.used_at).toBeNull();
    expect(set.picked_index).toBeNull();
    expect(updateTag).not.toHaveBeenCalled();

    db.failLinks = false;
    const retry = await pickAction({ suggestionSetId: SET_ID, index: 0 });
    expect(retry).toMatchObject({ ok: true, published: true });
    expect(db.creatures).toHaveLength(1);
  });

  // Phase 8, requirement 5.3.
  it("translates the picked creature once into the other language, in the same attempt", async () => {
    addSet();
    const res = await pickAction({ suggestionSetId: SET_ID, index: 0 });
    expect(res).toMatchObject({ ok: true, published: true });
    expect(translate).toHaveBeenCalledTimes(1);
    const [texts, from, to] = translate.mock.calls[0];
    expect([from, to]).toEqual(["en", "es"]);
    expect(texts).toMatchObject({ title: SUGGESTIONS[0].title, topic: SUGGESTIONS[0].topic });
    const [creature] = db.creatures;
    expect(creature.source_locale).toBe("en");
    expect(creature.i18n).toMatchObject({ es: { title: `ES ${SUGGESTIONS[0].title}` } });
    expect(creature.i18n_attempts).toBe(1);
    // The cache is expired after the translation is saved.
    expect(updateTag).toHaveBeenCalledWith("creatures");
    expect(touchedAttempts()).toBe(false);
  });

  it("writes the creature in the language of the set and translates into English", async () => {
    addSet({ locale: "es" });
    await pickAction({ suggestionSetId: SET_ID, index: 0 });
    expect(db.creatures[0].source_locale).toBe("es");
    expect(translate.mock.calls[0].slice(1, 3)).toEqual(["es", "en"]);
    expect(db.creatures[0].i18n).toHaveProperty("en");
  });

  it("still publishes when the translation fails, for a later retry", async () => {
    addSet();
    translate.mockRejectedValue(new Error("model down"));
    const res = await pickAction({ suggestionSetId: SET_ID, index: 0 });
    expect(res).toMatchObject({ ok: true, published: true });
    expect(db.creatures).toHaveLength(1);
    expect(db.creatures[0].i18n).toEqual({});
    expect(db.creatures[0].i18n_attempts).toBe(1);
    expect(updateTag).toHaveBeenCalledWith("creatures");
    expect(touchedAttempts()).toBe(false);
  });

  it("does not translate a demo pick (it is never saved)", async () => {
    addSet({ payload: { version: SUGGESTION_PAYLOAD_VERSION, source: "demo", suggestions: SUGGESTIONS } });
    await pickAction({ suggestionSetId: SET_ID, index: 0 });
    expect(translate).not.toHaveBeenCalled();
  });
});
