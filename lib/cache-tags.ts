// Cache settings for the shared creature reads (requirement 1.5).
//
// lib/queries.ts caches the creature feed, the creature detail and the vote
// threshold with `'use cache: remote'`, tagged with CREATURES_TAG. Writes that
// change those reads invalidate the tag:
//   - vote and stitch: Server Actions in app/actions/creatures.ts (updateTag)
//   - accept/decline on the creature page: app/actions/decision.ts (same)
//   - create: app/api/lab/route.ts (revalidateTag, expire 0)
//   - report (may hide a creature): the report Route Handler (same)
//
// Kept free of `next/cache` imports so it can be unit tested.

export const CREATURES_TAG = "creatures";

/**
 * Lifetime of the cached creature reads, in seconds. `revalidate: 30` is the
 * 30 s revalidation of requirement 1.5. `stale` is the client router's reuse
 * window (30 s is the minimum Next.js accepts). `expire` caps how old an entry
 * served after a quiet period can be before a request waits for fresh data.
 */
export const CREATURES_CACHE_LIFE: {
  stale: number;
  revalidate: number;
  expire: number;
} = {
  stale: 30,
  revalidate: 30,
  expire: 300,
};

/** Cache tag of one creature's comments (Phase 7, requirement 4). */
export function commentsTag(creatureId: string): string {
  return `comments:${creatureId}`;
}
