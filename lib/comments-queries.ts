import { cacheLife, cacheTag } from "next/cache";
import { CREATURES_CACHE_LIFE, commentsTag } from "@/lib/cache-tags";
import {
  countByCreature,
  isMissingColumnError,
  sortComments,
  toCommentView,
  type CommentRow,
  type CommentView,
  type PersonaLookup,
} from "@/lib/comment-view";
import { getAssociations, getDegreeMeta, getDegrees } from "@/lib/static-data";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Visible comments of one creature, next steps first, then the others, each
 * newest first. Cached per creature and invalidated by `commentsTag` after a
 * comment, next step or hide. Uses the cookie-less anon client (RLS only lets
 * it read visible comments), and the user id is turned into an alias here, so
 * neither the cache entry nor the page ever holds a user id.
 */
export async function getComments(creatureId: string): Promise<CommentView[]> {
  "use cache: remote";
  cacheTag(commentsTag(creatureId));
  cacheLife(CREATURES_CACHE_LIFE);
  const supabase = createPublicClient();
  const load = (columns: string) =>
    supabase
      .from("comments")
      .select(columns)
      .eq("creature_id", creatureId)
      .eq("hidden", false)
      .order("created_at", { ascending: false })
      .limit(200);
  let { data, error } = await load(`${COMMENT_COLUMNS}, ${PERSONA_COLUMNS}`);
  // Before migration 20250101000017 the persona columns do not exist: read the
  // Phase 7 columns and show every comment with the plain alias.
  if (error && isMissingColumnError(error)) {
    ({ data, error } = await load(COMMENT_COLUMNS));
  }
  if (error) throw new Error(`Failed to load comments: ${error.message}`);
  const lookup = commentPersonaLookup();
  return sortComments(
    ((data ?? []) as unknown as CommentRow[]).map((row) => toCommentView(row, lookup)),
  );
}

const COMMENT_COLUMNS = "id, user_id, body, tag, kind, association_id, created_at";
const PERSONA_COLUMNS = "persona_kind, persona_degree, persona_association";

/** Degree identity and association names for the comment labels, from /data. */
function commentPersonaLookup(): PersonaLookup {
  const degreeNames = new Map(getDegrees().map((d) => [d.id, d.name]));
  const associationNames = new Map(getAssociations().map((a) => [a.id, a.name]));
  return {
    degree(id) {
      const meta = getDegreeMeta(id);
      const name = degreeNames.get(id);
      return meta && name ? { icon: meta.icon, code: meta.code, color: meta.color, name } : null;
    },
    associationName: (id) => associationNames.get(id) ?? null,
  };
}

/**
 * Visible comment count per creature for a whole list, from one query
 * (`creature_id in (...)`), not one per card. Tagged with each creature's
 * `commentsTag`, so a new or hidden comment refreshes the counts. Hidden
 * comments are excluded here and by RLS. Pass ids sorted so equal lists share
 * a cache entry.
 */
export async function getCommentCounts(
  creatureIds: readonly string[],
): Promise<Record<string, number>> {
  "use cache: remote";
  const ids = [...new Set(creatureIds)].sort();
  for (const id of ids) cacheTag(commentsTag(id));
  cacheLife(CREATURES_CACHE_LIFE);
  if (ids.length === 0) return {};
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("comments")
    .select("creature_id")
    .in("creature_id", ids)
    .eq("hidden", false)
    .limit(10000);
  if (error) throw new Error(`Failed to load comment counts: ${error.message}`);
  return countByCreature(ids, (data ?? []) as { creature_id: string }[]);
}
