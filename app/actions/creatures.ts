"use server";

import { updateTag } from "next/cache";
import { isActionId, isStitchDecision } from "@/lib/action-input";
import { CREATURES_TAG } from "@/lib/cache-tags";
import { createClient } from "@/lib/supabase/server";
import {
  VOTE_FAILED_MESSAGE,
  persistVote,
  type VoteClient,
  type VoteResult,
} from "@/lib/vote";

// Writes that change the cached creature reads (requirement 1.5). They run
// here, on the server, so the `creatures` cache tag is only invalidated after
// a real, authenticated write: there is no revalidation-only endpoint that a
// visitor could call in a loop.
//
// Both use the anon-key server client with the caller's own session cookie,
// so RLS and the database functions decide what is allowed, exactly as when
// the browser wrote directly. `updateTag` (Server Actions only) expires the
// tag at once, so the page re-rendered after the action shows the new state.

export type StitchResult = { ok: true } | { ok: false; message: string };

const STITCH_FAILED_MESSAGE = "Couldn't save your response. Try again.";

/** Adds or removes the caller's vote. `currentlyVoted` is the state before the click. */
export async function voteAction(
  creatureId: unknown,
  currentlyVoted: unknown,
): Promise<VoteResult> {
  if (!isActionId(creatureId) || typeof currentlyVoted !== "boolean") {
    return { ok: false, message: VOTE_FAILED_MESSAGE };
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
    return { ok: false, message: VOTE_FAILED_MESSAGE };
  }
  if (result.ok) updateTag(CREATURES_TAG);
  return result;
}

/**
 * Records an association author's accept/decline (stitching). The
 * respond_to_creature function checks the caller is a non-anonymous member of
 * the association, that the association is part of the creature and that the
 * creature is voted or stitching, then recomputes its status.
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
    return { ok: false, message: STITCH_FAILED_MESSAGE };
  }
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("respond_to_creature", {
      creature_id: creatureId,
      association_id: associationId,
      decision,
    });
    if (error) return { ok: false, message: STITCH_FAILED_MESSAGE };
  } catch {
    return { ok: false, message: STITCH_FAILED_MESSAGE };
  }
  updateTag(CREATURES_TAG);
  return { ok: true };
}
