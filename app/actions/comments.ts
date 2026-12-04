"use server";

import { revalidatePath, updateTag } from "next/cache";
import { isActionId } from "@/lib/action-input";
import { CREATURES_TAG, commentsTag } from "@/lib/cache-tags";
import {
  commentError,
  persistComment,
  persistHide,
  persistNextStep,
  type CommentClient,
  type CommentResult,
} from "@/lib/comments";
import { createClient } from "@/lib/supabase/server";

// Comment writes. Server Actions are public POST endpoints: each one validates
// its input, applies the word filter and returns `{ ok: false, code, message }`
// instead of throwing. Permissions stay in the database (RLS insert policy,
// post_next_step and hide_comment check association_authors for auth.uid()), so
// a student cannot post next steps or hide comments by calling these directly.
// After a write, the creature's comments tag and detail page are refreshed.

function refresh(creatureId: string) {
  updateTag(commentsTag(creatureId));
  // The comment count and summary also show on cards and in the feed.
  updateTag(CREATURES_TAG);
  revalidatePath(`/creatures/${creatureId}`);
}

export async function postComment(
  creatureId: unknown,
  body: unknown,
  tag?: unknown,
): Promise<CommentResult> {
  let result: CommentResult;
  try {
    const supabase = await createClient();
    result = await persistComment(
      supabase as unknown as CommentClient,
      creatureId,
      body,
      tag,
    );
  } catch {
    return commentError("comment_failed");
  }
  if (result.ok && isActionId(creatureId)) refresh(creatureId);
  return result;
}

export async function postNextStep(
  creatureId: unknown,
  associationId: unknown,
  body: unknown,
): Promise<CommentResult> {
  let result: CommentResult;
  try {
    const supabase = await createClient();
    result = await persistNextStep(
      supabase as unknown as CommentClient,
      creatureId,
      associationId,
      body,
    );
  } catch {
    return commentError("comment_failed");
  }
  if (result.ok && isActionId(creatureId)) refresh(creatureId);
  return result;
}

/** `creatureId` is only used to refresh the right page after a successful hide. */
export async function hideComment(
  commentId: unknown,
  creatureId: unknown,
): Promise<CommentResult> {
  let result: CommentResult;
  try {
    const supabase = await createClient();
    result = await persistHide(supabase as unknown as CommentClient, commentId);
  } catch {
    return commentError("comment_failed");
  }
  if (result.ok) {
    if (isActionId(creatureId)) refresh(creatureId);
    else updateTag(CREATURES_TAG);
  }
  return result;
}
