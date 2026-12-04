// Display helpers for the comments section (Phase 7, requirement 4). Pure and
// free of Next.js so they can be unit tested.
import { aliasFor } from "./alias";
import type { CommentTag } from "./comments";
import { plural, type Translate } from "./i18n/format";
import type { DegreeMeta } from "./types";

/**
 * Who wrote a comment (Phase 8, requirement 7), from the persona the database
 * recorded at insert (migration 20250101000017):
 * - student: degree chip plus "student · <alias>", the alias seeded with the
 *   degree so the same visitor looks different per persona;
 * - author: association badge plus "<Association> team";
 * - legacy: comments without a persona (or with an unknown degree or
 *   association) keep the Phase 7 alias.
 *
 * Only data is stored here (the views are cached for everyone); the words
 * ("student", "team") are added at render time in the visitor's language by
 * commentDisplayName (Phase 8, requirement 5).
 */
export type CommentAuthor =
  | { kind: "legacy"; label: string }
  | {
      kind: "student";
      degreeId: string;
      degreeName: string;
      icon: string;
      code: string;
      color: string;
      /** The degree-seeded alias: "Sleepy Phantom #64". */
      alias: string;
    }
  | { kind: "author"; associationId: string; associationName: string };

/** A comment as the UI receives it. It never carries the user id or an email. */
export type CommentView = {
  id: string;
  /** The writer's alias (legacy and student) or association name (author). */
  alias: string;
  author: CommentAuthor;
  body: string;
  tag: CommentTag | null;
  kind: "comment" | "next_step";
  associationId: string | null;
  createdAt: string;
};

export type CommentRow = {
  id: string;
  user_id: string;
  body: string;
  tag: string | null;
  kind: string;
  association_id: string | null;
  created_at: string;
  // Phase 8 (migration 20250101000017); absent until it is applied.
  persona_kind?: string | null;
  persona_degree?: string | null;
  persona_association?: string | null;
};

/** Degree and association data the labels need, injected to keep this pure. */
export type PersonaLookup = {
  degree(
    id: string,
  ): (Pick<DegreeMeta, "icon" | "code" | "color"> & { name: string }) | null;
  associationName(id: string): string | null;
};

const NO_LOOKUP: PersonaLookup = {
  degree: () => null,
  associationName: () => null,
};

/** "<Association> team" */
export function teamLabel(associationName: string, t: Translate): string {
  return t("comments.teamName", { name: associationName });
}

/**
 * Writer's name as shown after the chip or badge: the alias,
 * "student · <alias>" or "<Association> team", in the active language.
 */
export function commentDisplayName(author: CommentAuthor, t: Translate): string {
  switch (author.kind) {
    case "student":
      return t("comments.studentName", { alias: author.alias });
    case "author":
      return teamLabel(author.associationName, t);
    default:
      return author.label;
  }
}

/**
 * Label of a comment's writer (req 7.2–7.5). The student alias is seeded with
 * `userId:degreeId`, so it is stable per persona and differs between personas
 * of the same visitor. The user id itself never leaves this function.
 */
export function commentAuthor(
  row: Pick<
    CommentRow,
    "user_id" | "persona_kind" | "persona_degree" | "persona_association"
  >,
  lookup: PersonaLookup = NO_LOOKUP,
): CommentAuthor {
  if (row.persona_kind === "student" && row.persona_degree) {
    const degree = lookup.degree(row.persona_degree);
    if (degree) {
      return {
        kind: "student",
        degreeId: row.persona_degree,
        degreeName: degree.name,
        icon: degree.icon,
        code: degree.code,
        color: degree.color,
        alias: aliasFor(`${row.user_id}:${row.persona_degree}`),
      };
    }
  }
  if (row.persona_kind === "author" && row.persona_association) {
    const associationName = lookup.associationName(row.persona_association);
    if (associationName) {
      return {
        kind: "author",
        associationId: row.persona_association,
        associationName,
      };
    }
  }
  return { kind: "legacy", label: aliasFor(row.user_id) };
}

/**
 * True when a read failed because a selected column does not exist yet
 * (Postgres 42703 through PostgREST, or PostgREST's schema-cache PGRST204).
 */
export function isMissingColumnError(error: { code?: string; message?: string }): boolean {
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /column .* does not exist/i.test(error.message ?? "")
  );
}

const TAGS: readonly string[] = ["like", "dislike", "idea"];

/** Maps a database row to a view, replacing the user id with its alias or persona label. */
export function toCommentView(
  row: CommentRow,
  lookup: PersonaLookup = NO_LOOKUP,
): CommentView {
  const author = commentAuthor(row, lookup);
  return {
    id: row.id,
    alias:
      author.kind === "student"
        ? author.alias
        : author.kind === "author"
          ? author.associationName
          : author.label,
    author,
    body: row.body,
    tag: row.tag && TAGS.includes(row.tag) ? (row.tag as CommentTag) : null,
    kind: row.kind === "next_step" ? "next_step" : "comment",
    associationId: row.association_id,
    createdAt: row.created_at,
  };
}

export type TagCounts = { like: number; dislike: number; idea: number };

/** Counts of visible comments per tag. Untagged comments and next steps are not counted. */
export function tagCounts(comments: readonly CommentView[]): TagCounts {
  const counts: TagCounts = { like: 0, dislike: 0, idea: 0 };
  for (const c of comments) {
    if (c.kind === "comment" && c.tag) counts[c.tag] += 1;
  }
  return counts;
}

/** "5 like · 2 don't · 1 idea", or "" when nothing is tagged. */
export function tagSummary(counts: TagCounts, t: Translate): string {
  const parts: string[] = [];
  if (counts.like > 0) parts.push(t("comments.summary.like", { count: counts.like }));
  if (counts.dislike > 0) parts.push(t("comments.summary.dislike", { count: counts.dislike }));
  if (counts.idea > 0) parts.push(plural(t, "comments.summary.idea", counts.idea));
  return parts.join(" · ");
}

/** "1 comment" / "3 comments" / "0 comments". */
export function commentCountLabel(n: number, t: Translate): string {
  return plural(t, "creature.comments", n);
}

/** Accessible sentence for the detail summary. */
export function tagSummaryLabel(counts: TagCounts, t: Translate): string {
  const parts = [
    counts.like > 0 ? plural(t, "comments.summarySpoken.like", counts.like) : null,
    counts.dislike > 0 ? plural(t, "comments.summarySpoken.dislike", counts.dislike) : null,
    counts.idea > 0 ? plural(t, "comments.summarySpoken.idea", counts.idea) : null,
  ].filter((p): p is string => p !== null);
  return parts.join(t("common.listSeparator"));
}

/** Groups rows of (creature_id) into a count per creature; ids with none get 0. */
export function countByCreature(
  ids: readonly string[],
  rows: readonly { creature_id: string }[],
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of ids) out[id] = 0;
  for (const r of rows) if (r.creature_id in out) out[r.creature_id] += 1;
  return out;
}

function time(c: CommentView): number {
  const t = Date.parse(c.createdAt);
  return Number.isNaN(t) ? 0 : t;
}

/** Next steps first, then the others; each group newest first. */
export function sortComments(comments: readonly CommentView[]): CommentView[] {
  const rank = (c: CommentView) => (c.kind === "next_step" ? 0 : 1);
  return [...comments].sort((a, b) => rank(a) - rank(b) || time(b) - time(a));
}

/**
 * The two associations the database treats as a creature's pair (first two by
 * id, as in post_next_step and hide_comment). The viewer's author rights over
 * comments are decided against this pair.
 */
export function commentPair(associationIds: readonly string[]): string[] {
  return [...associationIds].sort().slice(0, 2);
}

/** The viewer's own associations that belong to the creature's pair. */
export function authorPairIds(
  viewerAssociationIds: readonly string[],
  creatureAssociationIds: readonly string[],
): string[] {
  const pair = commentPair(creatureAssociationIds);
  return viewerAssociationIds.filter((id) => pair.includes(id));
}

/** "just now", "5 minutes ago", "2 hours ago", "3 days ago", then a date. */
export function relativeTime(iso: string, t: Translate, now: number = Date.now()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 60) return t("comments.time.justNow");
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return plural(t, "comments.time.minutes", minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return plural(t, "comments.time.hours", hours);
  const days = Math.floor(hours / 24);
  if (days < 30) return plural(t, "comments.time.days", days);
  return new Date(then).toISOString().slice(0, 10);
}
