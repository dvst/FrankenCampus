// Server write behind decideAction (Phase 8, requirement 8.4). Kept free of
// Next.js so it can be unit tested; app/actions/creatures.ts binds it to the
// request's Supabase client.
//
// Server Actions are public endpoints, so nothing from the client is trusted:
// persistDecision re-reads the creature, checks the association is part of
// its pair and the stage takes answers, then goes through persistResponse
// (checkAuthorOf on association_authors, the persona's source of truth, then
// respond_to_creature, which repeats the author, pair and stage checks). The
// optional note is posted with post_next_step, which checks authorship again.
import { isActionId, isStitchDecision } from "./action-input";
import {
  COMMENT_ERRORS,
  COMMENT_LENGTH_VARS,
  persistNextStep,
  validateComment,
  type CommentClient,
} from "./comments";
import type { MessageKey } from "./i18n/format";
import { displayAssociations } from "./creatures";
import {
  answersFromStatus,
  applyDecision,
  type DecisionErrorCode,
  type DecisionRequest,
  type DecisionResult,
  type DecisionView,
  type PairAnswer,
} from "./decision";
import { STITCH_ERROR_KEYS, persistResponse, type RespondClient } from "./respond";
import { isOpenForResponses } from "./role";
import type { CreatureStatus } from "./types";

/** Dictionary key of each code's message (Phase 8, requirement 5). */
const DECISION_ERROR_KEYS: Record<DecisionErrorCode, MessageKey> = {
  ...STITCH_ERROR_KEYS,
  note_invalid: COMMENT_ERRORS.invalid_input,
  note_blocked: COMMENT_ERRORS.blocked_word,
};

export function decisionError(code: DecisionErrorCode): DecisionResult {
  return code === "note_invalid"
    ? { ok: false, code, messageKey: DECISION_ERROR_KEYS[code], messageVars: { ...COMMENT_LENGTH_VARS } }
    : { ok: false, code, messageKey: DECISION_ERROR_KEYS[code] };
}

/** Validates the untrusted action input. A note on Decline is dropped. */
export function parseDecisionInput(
  input: unknown,
): { ok: true; value: DecisionRequest } | { ok: false; code: DecisionErrorCode } {
  if (!input || typeof input !== "object") return { ok: false, code: "invalid_input" };
  const { creatureId, associationId, decision, note } = input as Record<string, unknown>;
  if (!isActionId(creatureId) || !isActionId(associationId) || !isStitchDecision(decision)) {
    return { ok: false, code: "invalid_input" };
  }
  if (note !== undefined && note !== null && typeof note !== "string") {
    return { ok: false, code: "invalid_input" };
  }
  let cleanNote: string | null = null;
  if (decision === "accepted" && typeof note === "string" && note.trim() !== "") {
    // Same rules as a next-step comment: length and word filter.
    const checked = validateComment(note, null);
    if (!checked.ok) {
      return {
        ok: false,
        code: checked.code === "blocked_word" ? "note_blocked" : "note_invalid",
      };
    }
    cleanNote = checked.body;
  }
  return { ok: true, value: { creatureId, associationId, decision, note: cleanNote } };
}

/** Fresh (uncached) state of a creature; `answers` is null when unknown. */
export type CreatureDecisionState = {
  status: CreatureStatus;
  associationIds: string[];
  answers: PairAnswer[] | null;
};

export interface DecisionDeps {
  respond: RespondClient;
  comments: CommentClient;
  /** null when the creature does not exist or is hidden. */
  loadState(creatureId: string): Promise<CreatureDecisionState | null>;
}

/**
 * Every check runs on the server for every action. Order: input and note,
 * creature exists, association in its pair, stage open, then persistResponse
 * (author of that association, then respond_to_creature). The note is posted
 * only after a saved Accept, so an invalid note never leaves half an action.
 * The returned view is re-read after the write, so the client reconciles
 * with what the database decided.
 */
export async function persistDecision(
  deps: DecisionDeps,
  input: unknown,
): Promise<DecisionResult> {
  const parsed = parseDecisionInput(input);
  if (!parsed.ok) return decisionError(parsed.code);
  const { creatureId, associationId, decision, note } = parsed.value;

  let before: CreatureDecisionState | null;
  try {
    before = await deps.loadState(creatureId);
  } catch {
    return decisionError("stitch_failed");
  }
  if (!before) return decisionError("not_open");
  const pairIds = displayAssociations(before.associationIds);
  if (!pairIds.includes(associationId)) return decisionError("not_author");
  if (!isOpenForResponses(before.status)) return decisionError("not_open");

  const saved = await persistResponse(deps.respond, creatureId, associationId, decision);
  if (!saved.ok) return decisionError(saved.code);

  let notePosted = false;
  let noteError: MessageKey | undefined;
  if (decision === "accepted" && note) {
    const posted = await persistNextStep(deps.comments, creatureId, associationId, note);
    if (posted.ok) notePosted = true;
    else noteError = "decision.noteFailed";
  }

  const predicted = applyDecision(
    {
      status: before.status,
      answers: before.answers ?? answersFromStatus(before.status, pairIds),
    },
    associationId,
    decision,
  );
  let after: CreatureDecisionState | null = null;
  try {
    after = await deps.loadState(creatureId);
  } catch {
    after = null;
  }
  const view: DecisionView = after
    ? { status: after.status, answers: after.answers ?? predicted.answers }
    : predicted;

  return { ok: true, view, notePosted, ...(noteError ? { noteError } : {}) };
}
