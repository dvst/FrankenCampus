import { cacheLife, cacheTag } from "next/cache";
import { CREATURES_CACHE_LIFE, commentsTag } from "@/lib/cache-tags";
import { countByCreature, sortComments, toCommentView, type CommentRow, type CommentView } from "@/lib/comment-view";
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
  const { data, error } = await supabase
    .from("comments")
    .select("id, user_id, body, tag, kind, association_id, created_at")
    .eq("creature_id", creatureId)
    .eq("hidden", false)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Failed to load comments: ${error.message}`);
  return sortComments(((data ?? []) as CommentRow[]).map(toCommentView));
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
