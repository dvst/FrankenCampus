import { describe, expect, it } from "vitest";
import { aliasFor } from "./alias";
import {
  authorPairIds,
  commentAuthor,
  commentDisplayName,
  commentPair,
  isMissingColumnError,
  relativeTime,
  sortComments,
  toCommentView,
  type CommentRow,
  type CommentView,
  type PersonaLookup,
} from "./comment-view";
import { contrastRatio } from "./contrast";
import { getDegreesMeta } from "./static-data";
import { createT } from "./i18n/translate";

const t = createT("en");
const es = createT("es");

const view = (id: string, kind: CommentView["kind"], createdAt: string): CommentView => ({
  id,
  alias: "Sleepy Ghoul #1",
  author: { kind: "legacy", label: "Sleepy Ghoul #1" },
  body: "hello",
  tag: null,
  kind,
  associationId: null,
  createdAt,
});

// Requirement 4.4, 4.5.
describe("comment view helpers", () => {
  it("replaces the user id with an alias and drops unknown tags", () => {
    const v = toCommentView({
      id: "c1",
      user_id: "11111111-1111-4111-8111-111111111111",
      body: "hi there",
      tag: "bogus",
      kind: "comment",
      association_id: null,
      created_at: "2025-01-01T00:00:00Z",
    });
    expect(v.alias).toMatch(/^\w+ \w+ #\d+$/);
    expect(v.tag).toBeNull();
    expect(JSON.stringify(v)).not.toContain("11111111");
  });

  it("pins next steps first, each group newest first", () => {
    const sorted = sortComments([
      view("old", "comment", "2025-01-01T00:00:00Z"),
      view("step-old", "next_step", "2025-01-02T00:00:00Z"),
      view("new", "comment", "2025-01-05T00:00:00Z"),
      view("step-new", "next_step", "2025-01-03T00:00:00Z"),
    ]).map((c) => c.id);
    expect(sorted).toEqual(["step-new", "step-old", "new", "old"]);
  });

  it("matches the database pair (first two by id) for author rights", () => {
    expect(commentPair(["c", "a", "b"])).toEqual(["a", "b"]);
    expect(authorPairIds(["c", "a"], ["c", "a", "b"])).toEqual(["a"]);
    expect(authorPairIds([], ["a", "b"])).toEqual([]);
  });

  it("formats relative time", () => {
    const now = Date.parse("2025-01-10T12:00:00Z");
    expect(relativeTime("2025-01-10T11:59:50Z", t, now)).toBe("just now");
    expect(relativeTime("2025-01-10T11:55:00Z", t, now)).toBe("5 minutes ago");
    expect(relativeTime("2025-01-10T11:00:00Z", t, now)).toBe("1 hour ago");
    expect(relativeTime("2025-01-07T12:00:00Z", t, now)).toBe("3 days ago");
    expect(relativeTime("nope", t, now)).toBe("");
    expect(relativeTime("2025-01-10T11:55:00Z", es, now)).toBe("hace 5 minutos");
    expect(relativeTime("2025-01-10T11:00:00Z", es, now)).toBe("hace 1 hora");
  });
});

// Requirement 4.7.
describe("comment counts and tag summary", () => {
  const tagged = (id: string, tag: CommentView["tag"]): CommentView => ({
    ...view(id, "comment", "2025-01-01T00:00:00Z"),
    tag,
  });

  it("summarises tags like '5 like · 2 don't · 1 idea'", async () => {
    const { tagCounts, tagSummary } = await import("./comment-view");
    const list = [
      ...Array.from({ length: 5 }, (_, i) => tagged(`l${i}`, "like")),
      tagged("d1", "dislike"),
      tagged("d2", "dislike"),
      tagged("i1", "idea"),
      tagged("n1", null),
      view("s1", "next_step", "2025-01-02T00:00:00Z"),
    ];
    expect(tagSummary(tagCounts(list), t)).toBe("5 like · 2 don't · 1 idea");
    expect(tagSummary(tagCounts(list), es)).toBe("5 me gusta · 2 no me gusta · 1 idea");
  });

  it("omits zero tags, pluralises ideas and is empty with no tags", async () => {
    const { tagSummary } = await import("./comment-view");
    expect(tagSummary({ like: 0, dislike: 0, idea: 2 }, t)).toBe("2 ideas");
    expect(tagSummary({ like: 0, dislike: 0, idea: 0 }, t)).toBe("");
  });

  it("builds a spoken label with singular and plural", async () => {
    const { tagSummaryLabel } = await import("./comment-view");
    expect(tagSummaryLabel({ like: 1, dislike: 2, idea: 1 }, t)).toBe(
      "1 person likes it, 2 people don't like it, 1 idea",
    );
    expect(tagSummaryLabel({ like: 2, dislike: 1, idea: 0 }, es)).toBe(
      "a 2 personas les gusta, a 1 persona no le gusta",
    );
  });

  it("labels the comment count in singular and plural", async () => {
    const { commentCountLabel } = await import("./comment-view");
    expect(commentCountLabel(0, t)).toBe("0 comments");
    expect(commentCountLabel(1, t)).toBe("1 comment");
    expect(commentCountLabel(7, t)).toBe("7 comments");
    expect(commentCountLabel(1, es)).toBe("1 comentario");
    expect(commentCountLabel(0, es)).toBe("0 comentarios");
  });

  it("groups rows into one count per creature, zero when none", async () => {
    const { countByCreature } = await import("./comment-view");
    expect(
      countByCreature(["a", "b", "c"], [
        { creature_id: "a" },
        { creature_id: "a" },
        { creature_id: "b" },
        { creature_id: "zzz" },
      ]),
    ).toEqual({ a: 2, b: 1, c: 0 });
  });
});

// Phase 8, requirement 7: comment identity from the recorded persona.
describe("comment persona labels", () => {
  const userId = "6f1c2b7e-1111-4222-8333-944455556666";
  const lookup: PersonaLookup = {
    degree: (id) =>
      id === "computer-engineering"
        ? { icon: "💻", code: "CE", color: "#38BDF8", name: "Computer Engineering" }
        : id === "law"
          ? { icon: "⚖", code: "LW", color: "#FBBF24", name: "Law" }
          : null,
    associationName: (id) => (id === "ghoul" ? "GHOUL" : null),
  };
  const row = (persona: Partial<CommentRow>): CommentRow => ({
    id: "c1",
    user_id: userId,
    body: "hello there",
    tag: null,
    kind: "comment",
    association_id: null,
    created_at: "2025-01-01T00:00:00Z",
    ...persona,
  });
  const student = (degree: string) =>
    row({ persona_kind: "student", persona_degree: degree });

  it("labels a student with the degree chip data and a degree-seeded alias (7.2)", () => {
    const v = toCommentView(student("computer-engineering"), lookup);
    const alias = aliasFor(`${userId}:computer-engineering`);
    expect(v.author).toMatchObject({
      kind: "student",
      icon: "💻",
      code: "CE",
      degreeName: "Computer Engineering",
      alias,
    });
    expect(v.alias).toBe(alias);
    expect(commentDisplayName(v.author, t)).toBe(`student · ${alias}`);
    expect(commentDisplayName(v.author, es)).toBe(`estudiante · ${alias}`);
    expect(alias).toMatch(/^\w+ \w+ #\d{1,2}$/);
    expect(JSON.stringify(v)).not.toContain(userId);
  });

  it("labels an author as '<Association> team' (7.3)", () => {
    const v = toCommentView(
      row({ persona_kind: "author", persona_association: "ghoul" }),
      lookup,
    );
    expect(v.author).toEqual({ kind: "author", associationId: "ghoul", associationName: "GHOUL" });
    expect(commentDisplayName(v.author, t)).toBe("GHOUL team");
    expect(commentDisplayName(v.author, es)).toBe("Equipo de GHOUL");
  });

  it("keeps a next step's kind and association with the author label (7.3)", () => {
    const v = toCommentView(
      row({
        kind: "next_step",
        association_id: "ghoul",
        persona_kind: "author",
        persona_association: "ghoul",
      }),
      lookup,
    );
    expect(v.kind).toBe("next_step");
    expect(v.associationId).toBe("ghoul");
    expect(commentDisplayName(v.author, t)).toBe("GHOUL team");
  });

  it("shows comments without a persona, or with unknown ids, as before (7.5)", () => {
    const legacy = aliasFor(userId);
    expect(toCommentView(row({}), lookup).author).toEqual({ kind: "legacy", label: legacy });
    expect(toCommentView(row({}), lookup).alias).toBe(legacy);
    expect(toCommentView(student("unknown-degree"), lookup).alias).toBe(legacy);
    expect(
      toCommentView(row({ persona_kind: "author", persona_association: "nope" }), lookup).alias,
    ).toBe(legacy);
    // No lookup (e.g. before the data is wired) also falls back.
    expect(toCommentView(student("computer-engineering")).alias).toBe(legacy);
  });

  it("gives the same visitor different labels per persona (7.4)", () => {
    const name = (r: CommentRow) => commentDisplayName(commentAuthor(r, lookup), t);
    const labels = new Set([
      name(row({})),
      name(student("computer-engineering")),
      name(student("law")),
      name(row({ persona_kind: "author", persona_association: "ghoul" })),
    ]);
    expect(labels.size).toBe(4);
  });

  it("is stable per visitor and persona, and differs between personas for most visitors", () => {
    let differentAlias = 0;
    for (let i = 0; i < 200; i++) {
      const r = (degree: string) => ({
        user_id: `user-${i}`,
        persona_kind: "student",
        persona_degree: degree,
      });
      const ce = commentAuthor(r("computer-engineering"), lookup);
      expect(commentAuthor(r("computer-engineering"), lookup)).toEqual(ce);
      const law = commentAuthor(r("law"), lookup);
      expect(ce).not.toEqual(law);
      if (ce.kind === "student" && law.kind === "student" && ce.alias !== law.alias) {
        differentAlias += 1;
      }
    }
    expect(differentAlias).toBeGreaterThan(180);
  });

  it("detects a missing persona column so reads can fall back", () => {
    expect(isMissingColumnError({ code: "42703", message: "x" })).toBe(true);
    expect(
      isMissingColumnError({ message: "column comments.persona_kind does not exist" }),
    ).toBe(true);
    expect(isMissingColumnError({ code: "42501", message: "permission denied" })).toBe(false);
  });

  it("keeps dark ink at ≥ 4.5:1 on every degree colour (req 1.3)", () => {
    for (const [id, m] of Object.entries(getDegreesMeta())) {
      expect(contrastRatio(m.color, "#000000"), id).toBeGreaterThanOrEqual(4.5);
    }
  });
});
