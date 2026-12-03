"use server";

import { updateTag } from "next/cache";
import { isActionId, isStitchDecision } from "@/lib/action-input";
import { CREATURES_TAG } from "@/lib/cache-tags";
import {
  persistResponse,
  stitchError,
  type RespondClient,
  type StitchResult,
} from "@/lib/respond";
import { createClient } from "@/lib/supabase/server";
import {
  persistVote,
  voteError,
  type VoteClient,
  type VoteResult,
} from "@/lib/vote";

// Writes that change the cached creature reads (requirement 1.5). They run
// here, on the server, so the `creatures` cache tag is only invalidated after
// a real, authenticated write: there is no revalidation-only endpoint that a
// visitor could call in a loop.
//
// Server Actions are public POST endpoints, so each one checks its input and
// the caller's permissions itself (requirement 4.4) and returns
// `{ ok: false, code, message }` instead of throwing. Both use the anon-key
// server client with the caller's own session cookie, so RLS and the database
// functions still apply on top of these checks. `updateTag` (Server Actions
// only) expires the tag at once, so the page re-rendered after the action
// shows the new state.

export type { StitchResult } from "@/lib/respond";

/**
 * Adds or removes the caller's vote. `currentlyVoted` is the state before the
 * click. Voting is open to every role, including anonymous students; the
 * caller only needs a verified session.
 */
export async function voteAction(
  creatureId: unknown,
  currentlyVoted: unknown,
): Promise<VoteResult> {
  if (!isActionId(creatureId) || typeof currentlyVoted !== "boolean") {
    return voteError("invalid_input");
  }
  let result: VoteResult;
  try {
    const supabase = await createClient();
    // persistVote verifies the user with getUser() and writes under RLS
    // (votes: insert/delete only where auth.uid() = user_id).
    result = await persistVote(
      supabase as unknown as VoteClient,
      creatureId,
      currentlyVoted,
    );
  } catch {
    return voteError("vote_failed");
  }
  if (result.ok) updateTag(CREATURES_TAG);
  return result;
}

/**
 * Records an association author's accept/decline (stitching). Author-only:
 * persistResponse re-checks on the server that the caller is a non-anonymous
 * author of `associationId`, and respond_to_creature checks it again together
 * with the creature's associations and stage before recomputing its status.
 */
export async function stitchAction(
  creatureId: unknown,
  associationId: unknown,
  decision: unknown,
): Promise<StitchResult> {
  if (
    !isActionId(creatureId) ||
    !isActionId(associationId) ||
    !isStitchDecision(decision)
  ) {
    return stitchError("invalid_input");
  }
  let result: StitchResult;
  try {
    const supabase = await createClient();
    result = await persistResponse(
      supabase as unknown as RespondClient,
      creatureId,
      associationId,
      decision,
    );
  } catch {
    return stitchError("stitch_failed");
  }
  if (result.ok) updateTag(CREATURES_TAG);
  return result;
}
