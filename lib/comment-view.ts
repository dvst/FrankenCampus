// Display helpers for the comments section (Phase 7, requirement 4). Pure and
// free of Next.js so they can be unit tested.
import { aliasFor } from "./alias";
import type { CommentTag } from "./comments";
import { COMMENTS_COPY } from "./copy";
import type { DegreeMeta } from "./types";

/**
 * Who wrote a comment (Phase 8, requirement 7), from the persona the database
 * recorded at insert (migration 20250101000017):
 * - student: degree chip plus "student · <alias>", the alias seeded with the
 *   degree so the same visitor looks different per persona;
 * - author: association badge plus "<Association> team";
 * - legacy: comments without a persona (or with an unknown degree or
 *   association) keep the Phase 7 alias.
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
      /** "student · Sleepy Phantom #64" (shown after the chip). */
      name: string;
      /** Full text: "💻 CE student · Sleepy Phantom #64". */
      label: string;
    }
  | { kind: "author"; associationId: string; label: string };

/** A comment as the UI receives it. It never carries the user id or an email. */
export type CommentView = {
  id: string;
  /** Writer's display name: the alias, "student · <alias>" or "<Association> team". */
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
export function teamLabel(associationName: string): string {
  return `${associationName} ${COMMENTS_COPY.personaTeam}`;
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
      const alias = aliasFor(`${row.user_id}:${row.persona_degree}`);
      const name = `${COMMENTS_COPY.personaStudent} · ${alias}`;
      return {
        kind: "student",
        degreeId: row.persona_degree,
        degreeName: degree.name,
        icon: degree.icon,
        code: degree.code,
        color: degree.color,
        name,
        label: `${degree.icon} ${degree.code} ${name}`,
      };
    }
  }
  if (row.persona_kind === "author" && row.persona_association) {
    const associationName = lookup.associationName(row.persona_association);
    if (associationName) {
      return {
        kind: "author",
        associationId: row.persona_association,
        label: teamLabel(associationName),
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
    alias: author.kind === "student" ? author.name : author.label,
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
export function tagSummary(counts: TagCounts): string {
  const parts: string[] = [];
  if (counts.like > 0) parts.push(`${counts.like} like`);
  if (counts.dislike > 0) parts.push(`${counts.dislike} don't`);
  if (counts.idea > 0) parts.push(`${counts.idea} ${counts.idea === 1 ? "idea" : "ideas"}`);
  return parts.join(" · ");
}

/** "1 comment" / "3 comments" / "0 comments". */
export function commentCountLabel(n: number): string {
  return `${n} ${n === 1 ? "comment" : "comments"}`;
}

/** Accessible sentence for the detail summary. */
export function tagSummaryLabel(counts: TagCounts): string {
  const part = (n: number, one: string, many: string) =>
    n === 0 ? null : `${n} ${n === 1 ? one : many}`;
  const parts = [
    part(counts.like, "person likes it", "people like it"),
    part(counts.dislike, "person doesn't like it", "people don't like it"),
    part(counts.idea, "idea", "ideas"),
  ].filter((p): p is string => p !== null);
  return parts.join(", ");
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
export function relativeTime(iso: string, now: number = Date.now()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 60) return "just now";
  const plural = (n: number, unit: string) =>
    `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return plural(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return plural(hours, "hour");
  const days = Math.floor(hours / 24);
  if (days < 30) return plural(days, "day");
  return new Date(then).toISOString().slice(0, 10);
}
