import type { CreatureFormat } from "./types";

export const TOPIC_MIN = 10;
export const TOPIC_MAX = 300;
export const TITLE_MAX = 80;
export const SUMMARY_MAX = 400;
export const MIN_ASSOCIATIONS = 2;
export const MAX_ASSOCIATIONS = 3;

const FORMATS: readonly CreatureFormat[] = [
  "workshop",
  "hackathon",
  "mock-trial",
  "talk",
];

// Offensive words, Spanish and English. Matched as whole words, ignoring case and accents.
export const BLOCKED_WORDS: readonly string[] = [
  // Spanish
  "puta",
  "puto",
  "mierda",
  "joder",
  "coño",
  "cabron",
  "cabrona",
  "gilipollas",
  "pendejo",
  "marica",
  "maricon",
  "zorra",
  "follar",
  "polla",
  "nazi",
  "violar",
  "violacion",
  // English
  "fuck",
  "fucking",
  "shit",
  "bitch",
  "asshole",
  "bastard",
  "dick",
  "cunt",
  "whore",
  "slut",
  "nigger",
  "faggot",
  "rape",
  "porn",
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ñ/g, "n");
}

export function containsBlockedWord(
  text: string,
  list: readonly string[] = BLOCKED_WORDS,
): boolean {
  const tokens = new Set(normalize(text).split(/[^\p{L}\p{N}]+/u));
  return list.some((w) => tokens.has(normalize(w)));
}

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

export type ModelCreature = {
  title: string;
  summary: string;
  format: CreatureFormat;
  topic: string;
  associationIds: string[];
};

export type ModelOutputResult =
  | { ok: true; creature: ModelCreature }
  | { ok: false; rejected: boolean; reason: string };

function isNonEmptyString(v: unknown, max: number): v is string {
  return typeof v === "string" && v.trim().length > 0 && v.length <= max;
}

export function validateModelOutput(
  json: unknown,
  selectedIds: readonly string[],
): ModelOutputResult {
  const invalid = (reason: string): ModelOutputResult => ({
    ok: false,
    rejected: false,
    reason,
  });
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    return invalid("not-an-object");
  }
  const o = json as Record<string, unknown>;

  // Optional `rejected: true` (or the legacy status "rejected") means refuse and save nothing.
  if (o.rejected === true || o.status === "rejected") {
    return {
      ok: false,
      rejected: true,
      reason: typeof o.reason === "string" && o.reason ? o.reason : "rejected",
    };
  }
  if (o.status !== "ok") return invalid("bad-status");

  if (!isNonEmptyString(o.title, TITLE_MAX)) return invalid("bad-title");
  if (!isNonEmptyString(o.summary, SUMMARY_MAX)) return invalid("bad-summary");
  if (!FORMATS.includes(o.format as CreatureFormat)) return invalid("bad-format");
  if (typeof o.topic !== "string") return invalid("bad-topic");

  const ids = o.associationIds;
  if (!Array.isArray(ids) || !ids.every((i) => typeof i === "string")) {
    return invalid("bad-association-ids");
  }
  const got = new Set<string>(ids);
  const want = new Set(selectedIds);
  if (
    got.size !== ids.length ||
    got.size !== want.size ||
    ![...got].every((i) => want.has(i))
  ) {
    return invalid("association-mismatch");
  }

  return {
    ok: true,
    creature: {
      title: o.title,
      summary: o.summary,
      format: o.format as CreatureFormat,
      topic: o.topic,
      associationIds: [...ids] as string[],
    },
  };
}
