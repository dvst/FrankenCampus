"use server";

import { updateTag } from "next/cache";
import { isActionId } from "@/lib/action-input";
import { CREATURES_TAG, commentsTag } from "@/lib/cache-tags";
import type { CommentClient } from "@/lib/comments";
import type { DecisionResult } from "@/lib/decision";
import {
  loadDecisionState,
  type DecisionStateClient,
} from "@/lib/decision-queries";
import { decisionError, persistDecision } from "@/lib/decision-write";
import type { RespondClient } from "@/lib/respond";
import { createClient } from "@/lib/supabase/server";

/**
 * Accept / Decline on the creature page (Phase 8, requirement 8), with an
 * optional next-step note posted on Accept. Server Actions are public POST
 * endpoints, so persistDecision re-checks for every call that the creature
 * takes answers, that the association is part of its pair and that the
 * caller is an author of it (association_authors, kept in sync with the
 * persona by act_as); respond_to_creature and post_next_step then check it
 * again in the database. Uses the anon-key client with the caller's session,
 * so RLS applies on top.
 *
 * One `creatures` tag covers the creature page and its answers, the feeds and
 * the association pages (lib/queries.ts, lib/decision-queries.ts). updateTag
 * expires it at once, so the page re-rendered in this action's response
 * already shows the new status, stepper and drawing.
 */
export async function decideAction(input: unknown): Promise<DecisionResult> {
  let result: DecisionResult;
  try {
    const supabase = await createClient();
    result = await persistDecision(
      {
        respond: supabase as unknown as RespondClient,
        comments: supabase as unknown as CommentClient,
        loadState: (id) =>
          loadDecisionState(supabase as unknown as DecisionStateClient, id),
      },
      input,
    );
  } catch {
    return decisionError("stitch_failed");
  }
  if (result.ok) {
    updateTag(CREATURES_TAG);
    const creatureId = (input as { creatureId?: unknown }).creatureId;
    if (result.notePosted && isActionId(creatureId)) updateTag(commentsTag(creatureId));
  }
  return result;
}
