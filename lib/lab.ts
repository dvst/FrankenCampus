// Input checks for the student lab. The offensive-word filter and the prompt
// delimiters live in lib/lab-guard.ts; the model output schema lives in
// lib/lab-schema.ts.
export { BLOCKED_WORDS, containsBlockedWord } from "./lab-guard";

export const TOPIC_MIN = 10;
export const TOPIC_MAX = 300;
export const TITLE_MAX = 80;
export const SUMMARY_MAX = 400;
export const MIN_ASSOCIATIONS = 2;
export const MAX_ASSOCIATIONS = 3;

const URL_PATTERN = /(https?:\/\/|ftp:\/\/|www\.|\b[a-z0-9-]+\.(com|org|net|io|es|edu|co|app|dev|ly|me|info|xyz)\b)/i;

export type Validation = { ok: true } | { ok: false; reason: string };

export function validateTopic(text: string): Validation {
  const len = text.trim().length;
  if (len < TOPIC_MIN) return { ok: false, reason: "topic-too-short" };
  if (len > TOPIC_MAX) return { ok: false, reason: "topic-too-long" };
  if (URL_PATTERN.test(text)) return { ok: false, reason: "topic-has-url" };
  return { ok: true };
}

export function validateSelection(
  associationIds: readonly string[],
  matchableIds: readonly string[],
): Validation {
  if (
    associationIds.length < MIN_ASSOCIATIONS ||
    associationIds.length > MAX_ASSOCIATIONS
  ) {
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
