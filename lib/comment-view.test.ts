import { describe, expect, it } from "vitest";
import {
  authorPairIds,
  commentPair,
  relativeTime,
  sortComments,
  toCommentView,
  type CommentView,
} from "./comment-view";

const view = (id: string, kind: CommentView["kind"], createdAt: string): CommentView => ({
  id,
  alias: "Sleepy Ghoul #1",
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
    expect(relativeTime("2025-01-10T11:59:50Z", now)).toBe("just now");
    expect(relativeTime("2025-01-10T11:55:00Z", now)).toBe("5 minutes ago");
    expect(relativeTime("2025-01-10T11:00:00Z", now)).toBe("1 hour ago");
    expect(relativeTime("2025-01-07T12:00:00Z", now)).toBe("3 days ago");
    expect(relativeTime("nope", now)).toBe("");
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
    expect(tagSummary(tagCounts(list))).toBe("5 like · 2 don't · 1 idea");
  });

  it("omits zero tags, pluralises ideas and is empty with no tags", async () => {
    const { tagSummary } = await import("./comment-view");
    expect(tagSummary({ like: 0, dislike: 0, idea: 2 })).toBe("2 ideas");
    expect(tagSummary({ like: 0, dislike: 0, idea: 0 })).toBe("");
  });

  it("builds a spoken label with singular and plural", async () => {
    const { tagSummaryLabel } = await import("./comment-view");
    expect(tagSummaryLabel({ like: 1, dislike: 2, idea: 1 })).toBe(
      "1 person likes it, 2 people don't like it, 1 idea",
    );
  });

  it("labels the comment count in singular and plural", async () => {
    const { commentCountLabel } = await import("./comment-view");
    expect(commentCountLabel(0)).toBe("0 comments");
    expect(commentCountLabel(1)).toBe("1 comment");
    expect(commentCountLabel(7)).toBe("7 comments");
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
