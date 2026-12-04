import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { CREATURES_CACHE_LIFE, CREATURES_TAG, commentsTag } from "@/lib/cache-tags";
import {
  parseActivityRows,
  parseBasicRows,
  type ActivityRow,
  type ActivitySource,
} from "@/lib/association-stats";
import { createPublicClient } from "@/lib/supabase/public";

// Reads for the association profile page (Phase 8, requirement 12). Both are
// the same for every visitor, so they use the cookie-less anon client and are
// cached like the creature feed; votes, answers and the lab expire them
// through the `creatures` tag, next steps through each creature's comments
// tag.

// association_activity() does not exist until migration 20250101000021 runs:
// PostgREST answers PGRST202 (unknown function) or Postgres 42883.
const MISSING_FUNCTION_CODES = new Set(["PGRST202", "42883"]);

export type AssociationActivity = { rows: ActivityRow[]; source: ActivitySource };

/**
 * One row per visible creature of the association, from one call
 * (requirement 12.3). Before the migration, a plain read of the creatures'
 * status and creation time ("basic"). Never throws: on failure the page
 * shows empty numbers instead of an error.
 */
export async function getAssociationActivity(associationId: string): Promise<AssociationActivity> {
  "use cache: remote";
  cacheTag(CREATURES_TAG);
  cacheLife(CREATURES_CACHE_LIFE);
  const supabase = createPublicClient();
  try {
    const { data, error } = await supabase.rpc("association_activity", {
      p_association: associationId,
    });
    if (!error) return { rows: parseActivityRows(data), source: "timeline" };
    if (MISSING_FUNCTION_CODES.has(error.code ?? "")) {
      console.error("[association-stats] association_activity missing: run migration 20250101000021");
    } else {
      console.error("[association-stats] activity lookup failed:", error.message);
    }
    const basic = await supabase
      .from("creatures")
      .select("id, status, created_at, association_filter:creature_associations!inner(association_id)")
      .eq("association_filter.association_id", associationId)
      .eq("hidden", false)
      .order("created_at");
    if (basic.error) {
      console.error("[association-stats] creature lookup failed:", basic.error.message);
      return { rows: [], source: "basic" };
    }
    return { rows: parseBasicRows(basic.data), source: "basic" };
  } catch (err) {
    console.error("[association-stats] activity lookup failed:", err);
    return { rows: [], source: "basic" };
  }
}

export type AssociationNextStep = {
  id: string;
  creatureId: string;
  body: string;
  createdAt: string;
};

/** How many next steps the "Next steps" tab lists. */
export const NEXT_STEPS_LIMIT = 10;

/**
 * Latest visible next steps this association posted, on any of
 * `creatureIds` (its visible creatures), from one query. Pass the ids sorted
 * so equal lists share a cache entry. Never throws.
 */
export async function getAssociationNextSteps(
  associationId: string,
  creatureIds: readonly string[],
): Promise<AssociationNextStep[]> {
  "use cache: remote";
  const ids = [...new Set(creatureIds)].sort();
  for (const id of ids) cacheTag(commentsTag(id));
  cacheTag(CREATURES_TAG);
  cacheLife(CREATURES_CACHE_LIFE);
  if (ids.length === 0) return [];
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("comments")
      .select("id, creature_id, body, created_at")
      .eq("kind", "next_step")
      .eq("association_id", associationId)
      .eq("hidden", false)
      .in("creature_id", ids)
      .order("created_at", { ascending: false })
      .limit(NEXT_STEPS_LIMIT);
    if (error) {
      console.error("[association-stats] next steps lookup failed:", error.message);
      return [];
    }
    return ((data ?? []) as Record<string, unknown>[]).flatMap((r) =>
      typeof r.id === "string" &&
      typeof r.creature_id === "string" &&
      typeof r.body === "string" &&
      typeof r.created_at === "string"
        ? [{ id: r.id, creatureId: r.creature_id, body: r.body, createdAt: r.created_at }]
        : [],
    );
  } catch (err) {
    console.error("[association-stats] next steps lookup failed:", err);
    return [];
  }
}
