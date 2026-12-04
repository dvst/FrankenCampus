// Picking one suggestion of a set (Phase 8, requirement 9.5, 9.7, 9.10).
// Pure checks and result types, free of Next.js and Supabase so they can be
// unit tested; app/actions/lab-pick.ts runs the flow.
import type { LocalizedMessage, MessageKey } from "./i18n/format";
import type { DemoCreature } from "./demo-creatures";
import { PAIR_SIZE } from "./lab";
import { matchesSelection } from "./lab-schema";
import {
  SUGGESTION_COUNT,
  SUGGESTION_PAYLOAD_VERSION,
  parseLabLocale,
  suggestionHasBlockedWord,
  suggestionSchema,
  type LabLocale,
  type Suggestion,
  type SuggestionSource,
} from "./lab-suggestions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PickErrorCode =
  | "invalid_input"
  | "no_session"
  | "not_found"
  | "not_owner"
  | "expired"
  | "already_used"
  | "invalid_set"
  | "not_available"
  | "failed";

export type PickFailure = { ok: false; code: PickErrorCode } & LocalizedMessage;

/** The picked suggestion was published as a Proposed creature. */
export type PickPublished = {
  ok: true;
  published: true;
  creatureId: string;
  href: string;
} & LocalizedMessage;

/**
 * Demo set (the model was unavailable at Suggest time): like every Phase 7
 * demo creature, the pick is shown and never written to the database.
 */
export type PickDemo = {
  ok: true;
  published: false;
  demo: DemoCreature;
} & LocalizedMessage;

export type PickResult = PickPublished | PickDemo | PickFailure;

/** Dictionary key of each code's message (Phase 8, requirement 5). */
export const PICK_MESSAGES: Record<PickErrorCode, MessageKey> = {
  invalid_input: "lab.pick.invalidInput",
  no_session: "lab.pick.noSession",
  not_found: "lab.pick.notFound",
  not_owner: "lab.pick.notOwner",
  expired: "lab.pick.expired",
  already_used: "lab.pick.alreadyUsed",
  invalid_set: "lab.pick.invalidSet",
  not_available: "lab.pick.notAvailable",
  failed: "lab.pick.failed",
};

export function pickError(code: PickErrorCode): PickFailure {
  return { ok: false, code, messageKey: PICK_MESSAGES[code] };
}

/** Untrusted Server Action input: a set id (uuid) and an index 0..2. */
export function parsePickInput(
  input: unknown,
): { ok: true; suggestionSetId: string; index: number } | PickFailure {
  const body = (typeof input === "object" && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  const { suggestionSetId, index } = body;
  if (typeof suggestionSetId !== "string" || !UUID.test(suggestionSetId)) {
    return pickError("invalid_input");
  }
  if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= SUGGESTION_COUNT) {
    return pickError("invalid_input");
  }
  return { ok: true, suggestionSetId, index };
}

/** The lab_suggestions columns the pick reads. */
export type SuggestionSetRow = {
  id: string;
  user_id: string;
  locale: string;
  degree_id: string | null;
  payload: unknown;
  expires_at: string;
  used_at: string | null;
};

export type Pickable = {
  suggestion: Suggestion;
  source: SuggestionSource;
  degreeId: string;
  locale: LabLocale;
};

/**
 * Decides whether `row` can be picked at `index` by `userId` at `now`:
 * missing row (not_found), someone else's set (not_owner), already picked
 * (already_used), past expires_at (expired), and a payload that no longer
 * passes the checks (invalid_set): unknown version or source, not 3
 * suggestions, a suggestion that fails the schema, a pair that is not 2
 * different matchable ids, contributions that do not match the pair, or a
 * blocked word. The suggestion was checked at Suggest time; this repeats the
 * guardrails because the association list may have changed since.
 */
export function checkPickable(
  row: SuggestionSetRow | null,
  options: { userId: string; index: number; now: Date; matchableIds: readonly string[] },
): { ok: true; pickable: Pickable } | PickFailure {
  if (!row) return pickError("not_found");
  if (row.user_id !== options.userId) return pickError("not_owner");
  if (row.used_at) return pickError("already_used");
  const expires = Date.parse(row.expires_at);
  if (!Number.isFinite(expires) || expires <= options.now.getTime()) return pickError("expired");
  if (!row.degree_id) return pickError("invalid_set");

  const payload = row.payload as Record<string, unknown> | null;
  if (
    !payload ||
    payload.version !== SUGGESTION_PAYLOAD_VERSION ||
    (payload.source !== "model" && payload.source !== "demo") ||
    !Array.isArray(payload.suggestions) ||
    payload.suggestions.length !== SUGGESTION_COUNT
  ) {
    return pickError("invalid_set");
  }
  const parsed = suggestionSchema.safeParse(payload.suggestions[options.index]);
  if (!parsed.success) return pickError("invalid_set");
  const s = parsed.data;
  const [a, b] = s.associationIds;
  const matchable = new Set(options.matchableIds);
  if (
    s.associationIds.length !== PAIR_SIZE ||
    a === b ||
    !matchable.has(a) ||
    !matchable.has(b) ||
    !matchesSelection(
      s.contributions.map((c) => c.associationId),
      [a, b],
    )
  ) {
    return pickError("invalid_set");
  }
  const suggestion: Suggestion = { ...s, associationIds: [a, b] };
  if (suggestionHasBlockedWord(suggestion)) return pickError("invalid_set");
  return {
    ok: true,
    pickable: {
      suggestion,
      source: payload.source,
      degreeId: row.degree_id,
      locale: parseLabLocale(row.locale),
    },
  };
}

/** The demo creature shown for a picked demo suggestion (never saved). */
export function demoFromSuggestion(setId: string, index: number, s: Suggestion): DemoCreature {
  return {
    id: `demo-${setId.slice(0, 8)}-${index}`,
    title: s.title,
    summary: s.summary,
    description: s.summary,
    format: s.format,
    topic: s.topic,
    associationIds: [...s.associationIds],
    contributions: s.contributions.map((c) => ({ associationId: c.associationId, role: c.role })),
    twist: s.twist,
    fromYourIdea: s.fromYourIdea,
  };
}
