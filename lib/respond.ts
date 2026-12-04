// Write behind the stitch Server Action (app/actions/creatures.ts): an
// association author accepts or declines a creature. Kept free of Next.js so
// it can be unit tested.
//
// Two server-side checks, so the client is never trusted (requirement 4.4):
// 1. checkAuthorOf: the caller has an association_authors row for it.
// 2. respond_to_creature (security definer) repeats that check and also
//    verifies the association is part of the creature and the stage is open.
import type { StitchDecision } from "./action-input";
import type { LocalizedMessage, MessageKey } from "./i18n/format";
import { checkAuthorOf, type AuthorCheckClient } from "./role";

export type StitchErrorCode =
  | "invalid_input"
  | "no_session"
  | "not_author"
  | "not_open"
  | "stitch_failed";

/** Dictionary key of each code's message (Phase 8, requirement 5). */
export const STITCH_ERROR_KEYS: Record<StitchErrorCode, MessageKey> = {
  invalid_input: "errors.stitch.invalid_input",
  no_session: "errors.stitch.no_session",
  not_author: "errors.stitch.not_author",
  not_open: "errors.stitch.not_open",
  stitch_failed: "errors.stitch.stitch_failed",
};

export type StitchResult =
  | { ok: true }
  | ({ ok: false; code: StitchErrorCode } & LocalizedMessage);

export interface RespondClient extends AuthorCheckClient {
  rpc(
    fn: "respond_to_creature",
    args: { creature_id: string; association_id: string; decision: StitchDecision },
  ): PromiseLike<{ error: { code?: string; message: string } | null }>;
}

export function stitchError(code: StitchErrorCode): StitchResult {
  return { ok: false, code, messageKey: STITCH_ERROR_KEYS[code] };
}

/** Maps a respond_to_creature error to a code; raw messages never reach the UI. */
function codeForRpcError(code: string | undefined): StitchErrorCode {
  // 42501: not signed in or not a member. 22023: association not part of the
  // creature, or the creature is not voted or stitching.
  if (code === "42501") return "not_author";
  if (code === "22023") return "not_open";
  return "stitch_failed";
}

export async function persistResponse(
  client: RespondClient,
  creatureId: string,
  associationId: string,
  decision: StitchDecision,
): Promise<StitchResult> {
  const check = await checkAuthorOf(client, associationId);
  if (!check.ok) {
    return stitchError(check.code === "check_failed" ? "stitch_failed" : check.code);
  }
  try {
    const { error } = await client.rpc("respond_to_creature", {
      creature_id: creatureId,
      association_id: associationId,
      decision,
    });
    if (error) return stitchError(codeForRpcError(error.code));
    return { ok: true };
  } catch {
    return stitchError("stitch_failed");
  }
}
