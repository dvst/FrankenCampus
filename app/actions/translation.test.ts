import { beforeEach, describe, expect, it, vi } from "vitest";

// Phase 8, requirement 5.3: the creature page asks for a missing translation.
// The language is the server's, every try is claimed in the database, and
// however often the action is called, one creature gets at most 3 model
// calls. lab_attempts is never touched.

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({ rows: [] as Row[], tables: [] as string[], missingColumn: false }));
const request = vi.hoisted(() => ({ locale: "en" as "en" | "es" }));
const updateTag = vi.hoisted(() => vi.fn());
const translate = vi.hoisted(() => vi.fn());

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ updateTag }));
vi.mock("@/lib/i18n/server", () => ({ getLocale: async () => request.locale }));
vi.mock("@/lib/bedrock", () => ({ translateCreatureTexts: translate }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from(table: string) {
      db.tables.push(table);
      const filters: [string, unknown][] = [];
      let patch: Row | null = null;
      const run = async () => {
        if (db.missingColumn) return { data: null, error: { code: "42703", message: "column does not exist" } };
        const hits = db.rows.filter((r) => filters.every(([k, v]) => r[k] === v));
        if (patch) {
          for (const r of hits) Object.assign(r, patch);
          return { data: hits[0] ? { id: hits[0].id } : null, error: null };
        }
        return { data: hits[0] ? { ...hits[0] } : null, error: null };
      };
      const q: Record<string, unknown> = {
        select: () => q,
        update: (p: Row) => ((patch = p), q),
        eq: (k: string, v: unknown) => (filters.push([k, v]), q),
        maybeSingle: run,
        then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => run().then(resolve, reject),
      };
      return q;
    },
  }),
}));

import { requestTranslationAction } from "./translation";

function addCreature(overrides: Row = {}): Row {
  const row: Row = {
    id: "robots-en-el-juzgado-1a2b3c4d",
    title: "Robots en el juzgado",
    summary: "Un juicio simulado.",
    description: "Un juicio simulado.",
    topic: "Responsabilidad",
    twist: "Giro.",
    from_your_idea: "Idea.",
    contributions: [{ associationId: "ghoul", role: "Rol." }],
    hidden: false,
    source_locale: "es",
    i18n: {},
    i18n_attempts: 1,
    i18n_attempted_at: new Date(Date.now() - 60 * 60_000).toISOString(),
    ...overrides,
  };
  db.rows.push(row);
  return row;
}

beforeEach(() => {
  db.rows = [];
  db.tables = [];
  db.missingColumn = false;
  request.locale = "en";
  updateTag.mockReset();
  translate.mockReset();
  translate.mockResolvedValue({
    title: "Robots in court",
    summary: "A mock trial.",
    topic: "Liability",
    twist: "Twist.",
    fromYourIdea: "Idea.",
    contributions: [{ associationId: "ghoul", role: "Role." }],
  });
});

describe("requestTranslationAction", () => {
  it("translates into the visitor's language and expires the creatures cache", async () => {
    const row = addCreature();
    expect(await requestTranslationAction(row.id)).toEqual({ translated: true });
    expect(translate).toHaveBeenCalledTimes(1);
    expect(translate.mock.calls[0].slice(1, 3)).toEqual(["es", "en"]);
    expect(row.i18n).toMatchObject({ en: { title: "Robots in court" } });
    expect(updateTag).toHaveBeenCalledWith("creatures");
    expect(db.tables).not.toContain("lab_attempts");
  });

  it("does nothing for the creature's own language or a translated creature", async () => {
    const row = addCreature();
    request.locale = "es";
    expect(await requestTranslationAction(row.id)).toEqual({ translated: false });
    request.locale = "en";
    row.i18n = { en: { title: "A", summary: "B", topic: "C" } };
    expect(await requestTranslationAction(row.id)).toEqual({ translated: false });
    expect(translate).not.toHaveBeenCalled();
  });

  it("is bounded: many calls for a failing creature cause at most the remaining tries", async () => {
    const row = addCreature({ i18n_attempts: 2 });
    translate.mockRejectedValue(new Error("down"));
    for (let i = 0; i < 10; i++) await requestTranslationAction(row.id);
    // One try was left (3 in total), and the 10-minute gap blocks the rest.
    expect(translate).toHaveBeenCalledTimes(1);
    expect(row.i18n_attempts).toBe(3);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses bad ids, unknown creatures and a database without the columns", async () => {
    expect(await requestTranslationAction("../etc")).toEqual({ translated: false });
    expect(await requestTranslationAction(42)).toEqual({ translated: false });
    expect(await requestTranslationAction("no-such-creature")).toEqual({ translated: false });
    db.missingColumn = true;
    addCreature();
    expect(await requestTranslationAction("robots-en-el-juzgado-1a2b3c4d")).toEqual({ translated: false });
    expect(translate).not.toHaveBeenCalled();
  });
});
