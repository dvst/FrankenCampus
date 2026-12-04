// Accept / Decline on the creature page (Phase 8, requirement 8). Client-safe
// helpers, free of Next.js and React so they can be unit tested:
//   - decisionAccess: who sees the answers and who gets the buttons (UI only);
//   - applyDecision: the optimistic view, mirroring recompute_creature_status;
//   - runDecision: optimistic update, then reconcile or roll back.
// The server write lives in lib/decision-write.ts; it never trusts any of this.
import type { StitchDecision } from "./action-input";
import type { LocalizedMessage, MessageKey, Translate } from "./i18n/format";
import { STITCH_ERROR_KEYS, type StitchErrorCode } from "./respond";
import { isOpenForResponses, type Viewer } from "./role";
import type { CreatureStatus } from "./types";

export type AnswerState = "accepted" | "declined" | "pending";
export type PairAnswer = { associationId: string; state: AnswerState };
/** What the decision box shows: the creature's status and both answers. */
export type DecisionView = { status: CreatureStatus; answers: PairAnswer[] };

const ANSWER_STATES: readonly AnswerState[] = ["accepted", "declined", "pending"];

export type DecisionAccess = {
  /** The answers are shown once the creature has its votes (not Proposed). */
  show: boolean;
  /** Pair associations the viewer may answer for now (empty: no buttons). */
  eligibleIds: string[];
};

/**
 * Requirement 8.1, 8.3. Buttons only for authors of one of the pair's
 * associations while the creature is Voted or Stitching; everyone else (other
 * associations' authors, students) sees the answers without buttons. This
 * only drives the UI; persistDecision re-checks everything on the server.
 */
export function decisionAccess(
  viewer: Viewer,
  creature: { status: CreatureStatus; pairIds: readonly string[] },
): DecisionAccess {
  const show = creature.status !== "proposed";
  if (!show || !isOpenForResponses(creature.status) || viewer.role !== "author") {
    return { show, eligibleIds: [] };
  }
  return {
    show,
    eligibleIds: creature.pairIds.filter((id) => viewer.associationIds.includes(id)),
  };
}

/** Rows of creature_answers() in pair order; unknown or missing ones are pending. */
export function parseAnswerRows(
  rows: unknown,
  pairIds: readonly string[],
): PairAnswer[] | null {
  if (!Array.isArray(rows)) return null;
  const byId = new Map<string, AnswerState>();
  for (const row of rows) {
    const id = (row as { association_id?: unknown } | null)?.association_id;
    const state = (row as { state?: unknown } | null)?.state;
    if (typeof id === "string" && ANSWER_STATES.includes(state as AnswerState)) {
      byId.set(id, state as AnswerState);
    }
  }
  return pairIds.map((associationId) => ({
    associationId,
    state: byId.get(associationId) ?? "pending",
  }));
}

/**
 * Best guess from the status alone, used when creature_answers() is not
 * available (migration 20250101000019 not applied): Alive means both
 * accepted; otherwise the answers are shown as waiting.
 */
export function answersFromStatus(
  status: CreatureStatus,
  pairIds: readonly string[],
): PairAnswer[] {
  const state: AnswerState = status === "alive" ? "accepted" : "pending";
  return pairIds.map((associationId) => ({ associationId, state }));
}

/**
 * The view right after `associationId` answers `decision`, computed the way
 * recompute_creature_status does: a decline sends the creature back to Voted
 * and clears the other acceptances; both accepted makes it Alive; one accepted
 * makes it Stitching. Stages that take no answers are returned unchanged.
 */
export function applyDecision(
  view: DecisionView,
  associationId: string,
  decision: StitchDecision,
): DecisionView {
  if (!isOpenForResponses(view.status)) return view;
  if (!view.answers.some((a) => a.associationId === associationId)) return view;
  let answers = view.answers.map((a) =>
    a.associationId === associationId ? { ...a, state: decision as AnswerState } : a,
  );
  let status: CreatureStatus;
  if (answers.some((a) => a.state === "declined")) {
    answers = answers.map((a) =>
      a.state === "accepted" ? { ...a, state: "pending" as AnswerState } : a,
    );
    status = "voted";
  } else if (answers.length > 0 && answers.every((a) => a.state === "accepted")) {
    status = "alive";
  } else if (answers.some((a) => a.state === "accepted")) {
    status = "stitching";
  } else {
    status = "voted";
  }
  return { status, answers };
}

/** Visible name of a status in the active language ("Stitching", "Cosiéndose"). */
export function statusLabel(status: CreatureStatus, t: Translate): string {
  return ["proposed", "voted", "stitching", "alive"].includes(status)
    ? t(`status.${status}.label` as MessageKey)
    : status;
}

export type DecisionErrorCode = StitchErrorCode | "note_invalid" | "note_blocked";

export type DecisionResult =
  | {
      ok: true;
      view: DecisionView;
      /** True when the note was posted as a next step. */
      notePosted: boolean;
      /** Dictionary key, set when the answer was saved but the note could not be posted. */
      noteError?: MessageKey;
    }
  | ({ ok: false; code: DecisionErrorCode } & LocalizedMessage);

export type DecisionRequest = {
  creatureId: string;
  associationId: string;
  decision: StitchDecision;
  /** Optional next-step note; the server keeps it only for Accept. */
  note: string | null;
};

/**
 * Requirement 8.2: show the answer at once, then keep the server's view, or
 * put the previous view back when the write fails or throws. `apply` sets
 * the view shown by the component.
 */
export async function runDecision(
  current: DecisionView,
  request: DecisionRequest,
  send: (request: DecisionRequest) => Promise<DecisionResult>,
  apply: (view: DecisionView) => void,
): Promise<DecisionResult> {
  apply(applyDecision(current, request.associationId, request.decision));
  let result: DecisionResult;
  try {
    result = await send(request);
  } catch {
    result = {
      ok: false,
      code: "stitch_failed",
      messageKey: STITCH_ERROR_KEYS.stitch_failed,
    };
  }
  apply(result.ok ? result.view : current);
  return result;
}
