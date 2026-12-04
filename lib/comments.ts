// Comment write logic (Phase 7, requirement 4), kept free of Next.js so it can
// be unit tested. app/actions/comments.ts binds it to the request's Supabase
// client and invalidates the caches after a successful write.
//
// Server Actions are public endpoints, so every input is validated here and the
// database re-checks it (RLS insert policy, post_next_step, hide_comment).
import { z } from "zod";
import { isActionId } from "./action-input";
import type { LocalizedMessage, MessageKey } from "./i18n/format";
import { containsBlockedWord } from "./lab-guard";

export const COMMENT_MIN = 3;
export const COMMENT_MAX = 500;
export const COMMENT_TAGS = ["like", "dislike", "idea"] as const;
export type CommentTag = (typeof COMMENT_TAGS)[number];

/** Same limit as the insert policy: 5 comments per 10 minutes. */
export const COMMENT_RATE_LIMIT = 5;

export type CommentErrorCode =
  | "invalid_input"
  | "blocked_word"
  | "rate_limited"
  | "no_session"
  | "not_author"
  | "not_found"
  | "comment_failed";

/** Dictionary key of each code's message (Phase 8, requirement 5). */
export const COMMENT_ERRORS: Record<CommentErrorCode, MessageKey> = {
  invalid_input: "errors.comment.invalid_input",
  blocked_word: "errors.comment.blocked_word",
  rate_limited: "errors.comment.rate_limited",
  no_session: "errors.comment.no_session",
  not_author: "errors.comment.not_author",
  not_found: "errors.comment.not_found",
  comment_failed: "errors.comment.comment_failed",
};

/** {min} and {max} of the length message. */
export const COMMENT_LENGTH_VARS = { min: COMMENT_MIN, max: COMMENT_MAX } as const;

export type CommentResult =
  | { ok: true }
  | ({ ok: false; code: CommentErrorCode } & LocalizedMessage);

export function commentError(code: CommentErrorCode): CommentResult {
  return code === "invalid_input"
    ? { ok: false, code, messageKey: COMMENT_ERRORS[code], messageVars: { ...COMMENT_LENGTH_VARS } }
    : { ok: false, code, messageKey: COMMENT_ERRORS[code] };
}

const bodySchema = z.string().trim().min(COMMENT_MIN).max(COMMENT_MAX);

const commentSchema = z.object({
  body: bodySchema,
  tag: z.enum(COMMENT_TAGS).nullish(),
});

/** Validates and cleans the body and tag. The word filter runs on the body. */
export function validateComment(
  body: unknown,
  tag: unknown,
):
  | { ok: true; body: string; tag: CommentTag | null }
  | { ok: false; code: "invalid_input" | "blocked_word" } {
  const parsed = commentSchema.safeParse({
    body,
    tag: tag === "" ? null : tag,
  });
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  if (containsBlockedWord(parsed.data.body)) {
    return { ok: false, code: "blocked_word" };
  }
  return { ok: true, body: parsed.data.body, tag: parsed.data.tag ?? null };
}

type DbError = { code?: string; message: string } | null;

// Minimal slice of the Supabase client used here.
export interface CommentClient {
  auth: {
    getUser(): Promise<{ data: { user: { id: string } | null } }>;
    signInAnonymously(): Promise<{
      data: { session: unknown | null };
      error: { message: string } | null;
    }>;
  };
  rpc(
    fn: "recent_comment_count" | "post_next_step" | "hide_comment",
    args?: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: DbError }>;
  from(table: "comments"): {
    insert(row: {
      creature_id: string;
      body: string;
      tag: CommentTag | null;
    }): PromiseLike<{ error: DbError }>;
  };
}

/** Uses the current session, or starts an anonymous one when there is none. */
async function ensureAnonymousSession(client: CommentClient): Promise<boolean> {
  const { data } = await client.auth.getUser();
  if (data.user) return true;
  const { data: created, error } = await client.auth.signInAnonymously();
  return !error && !!created.session;
}

function mapRpcError(error: NonNullable<DbError>): CommentErrorCode {
  if (error.code === "42501") return "not_author";
  if (error.code === "22023") {
    return error.message.includes("not_found") ? "not_found" : "invalid_input";
  }
  return "comment_failed";
}

/** Posts a plain comment as the caller (user_id comes from the database). */
export async function persistComment(
  client: CommentClient,
  creatureId: unknown,
  body: unknown,
  tag: unknown,
): Promise<CommentResult> {
  if (!isActionId(creatureId)) return commentError("invalid_input");
  const checked = validateComment(body, tag);
  if (!checked.ok) return commentError(checked.code);
  try {
    if (!(await ensureAnonymousSession(client))) return commentError("no_session");

    // Friendly pre-check; the insert policy enforces the same limit.
    const { data: count } = await client.rpc("recent_comment_count");
    if (typeof count === "number" && count >= COMMENT_RATE_LIMIT) {
      return commentError("rate_limited");
    }

    const { error } = await client.from("comments").insert({
      creature_id: creatureId,
      body: checked.body,
      tag: checked.tag,
    });
    if (error) {
      // 42501: the insert policy refused the row (rate limit raced past the check).
      if (error.code === "42501") return commentError("rate_limited");
      console.error("comment insert failed:", error.message);
      return commentError("comment_failed");
    }
    return { ok: true };
  } catch (err) {
    console.error("comment insert failed:", err);
    return commentError("comment_failed");
  }
}

/** Posts a next step through post_next_step(), which checks the author role. */
export async function persistNextStep(
  client: CommentClient,
  creatureId: unknown,
  associationId: unknown,
  body: unknown,
): Promise<CommentResult> {
  if (!isActionId(creatureId) || !isActionId(associationId)) {
    return commentError("invalid_input");
  }
  const checked = validateComment(body, null);
  if (!checked.ok) return commentError(checked.code);
  try {
    if (!(await ensureAnonymousSession(client))) return commentError("no_session");
    const { error } = await client.rpc("post_next_step", {
      p_creature: creatureId,
      p_association: associationId,
      p_body: checked.body,
    });
    if (error) {
      const code = mapRpcError(error);
      if (code === "comment_failed") console.error("post_next_step failed:", error.message);
      return commentError(code);
    }
    return { ok: true };
  } catch (err) {
    console.error("post_next_step failed:", err);
    return commentError("comment_failed");
  }
}

/** Hides a comment through hide_comment(), which checks the author role. */
export async function persistHide(
  client: CommentClient,
  commentId: unknown,
): Promise<CommentResult> {
  if (!z.uuid().safeParse(commentId).success) return commentError("invalid_input");
  try {
    const { data } = await client.auth.getUser();
    if (!data.user) return commentError("no_session");
    const { error } = await client.rpc("hide_comment", { p_comment: commentId });
    if (error) {
      const code = mapRpcError(error);
      if (code === "comment_failed") console.error("hide_comment failed:", error.message);
      return commentError(code);
    }
    return { ok: true };
  } catch (err) {
    console.error("hide_comment failed:", err);
    return commentError("comment_failed");
  }
}
