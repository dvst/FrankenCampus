// Input checks for the student lab. The offensive-word filter and the prompt
// delimiters live in lib/lab-guard.ts; the model output schema lives in
// lib/lab-schema.ts.
export { BLOCKED_WORDS, containsBlockedWord } from "./lab-guard";

// Phase 7 (req 2.1): the student's topic is required, free text, 1..280 chars
// after trimming.
export const TOPIC_MIN = 1;
export const TOPIC_MAX = 280;
// Phase 7 (req 2.2): limits of the model output. `name` is saved as the
// creature title; `topic` is the topic the model proposes (not the student's
// request, which is TOPIC_MAX above).
export const NAME_MAX = 60;
export const PROPOSED_TOPIC_MAX = 120;
export const DESCRIPTION_MAX = 400;
export const ROLE_MAX = 160;
// Phase 7 (req 3.2): the creative twist and what was kept from the student's idea.
export const TWIST_MAX = 200;
export const FROM_IDEA_MAX = 160;
// Phase 7 (req 3.4): reject output whose title + summary overlaps the idea more than this.
export const TOO_LITERAL_MAX = 0.8;
// Phase 7 (req 1): every new creature combines exactly 2 associations.
export const PAIR_SIZE = 2;
export const MIN_ASSOCIATIONS = PAIR_SIZE;
export const MAX_ASSOCIATIONS = PAIR_SIZE;

const URL_PATTERN = /(https?:\/\/|ftp:\/\/|www\.|\b[a-z0-9-]+\.(com|org|net|io|es|edu|co|app|dev|ly|me|info|xyz)\b)/i;

export type Validation = { ok: true } | { ok: false; reason: string };

/** True when `value` is a string with at least one non-space character. */
export function hasTopic(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= TOPIC_MIN;
}

export function validateTopic(text: string): Validation {
  const len = text.trim().length;
  if (len < TOPIC_MIN) return { ok: false, reason: "topic-empty" };
  if (len > TOPIC_MAX) return { ok: false, reason: "topic-too-long" };
  if (URL_PATTERN.test(text)) return { ok: false, reason: "topic-has-url" };
  return { ok: true };
}

export function validateSelection(
  associationIds: readonly string[],
  matchableIds: readonly string[],
): Validation {
  if (associationIds.length !== PAIR_SIZE) {
    return { ok: false, reason: "selection-size" };
  }
  if (new Set(associationIds).size !== associationIds.length) {
    return { ok: false, reason: "selection-duplicate" };
  }
  const matchable = new Set(matchableIds);
  if (!associationIds.every((id) => matchable.has(id))) {
    return { ok: false, reason: "selection-not-matchable" };
  }
  return { ok: true };
}
