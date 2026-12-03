// Key-moment motion (requirement 7.4). Only two things animate on purpose:
// the vote bounce and the alive flash. These helpers decide when each one
// starts, so the animation follows the event and never a plain re-render.
// The CSS for both lives inside `prefers-reduced-motion: no-preference`.
import type { CreatureStatus } from "./types";

/**
 * The vote button bounces only once the server confirmed a new vote. Removing
 * a vote, or a failed write (already rolled back), does not bounce.
 */
export function shouldBounce(
  previouslyVoted: boolean,
  result: { ok: boolean },
): boolean {
  return result.ok && !previouslyVoted;
}

/**
 * The alive flash starts when a creature is first shown as alive (on mount,
 * when `onMount` is set) or when its status changes to alive between renders,
 * for example after the last association accepted. Staying alive does not
 * flash again.
 */
export function startsAliveFlash(
  previous: CreatureStatus | null,
  next: CreatureStatus,
  onMount: boolean,
): boolean {
  if (next !== "alive") return false;
  if (previous === null) return onMount;
  return previous !== "alive";
}
