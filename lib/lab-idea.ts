// Lab idea box and degree resolution (Phase 8, requirement 9.1, 9.2). Free of
// Next.js so it can be unit tested; app/actions/lab-suggest.ts and
// app/api/lab/route.ts bind it to the request.
import { LAB_SUGGEST_COPY } from "./copy";
import { TOPIC_MAX, TOPIC_MIN, validateTopic } from "./lab";
import type { Persona } from "./persona";

// Same bounds as the Phase 7 topic: 1..280 characters after trimming.
export const IDEA_MIN = TOPIC_MIN;
export const IDEA_MAX = TOPIC_MAX;

export type IdeaErrorCode = "idea_empty" | "idea_too_long" | "idea_has_url";

export type IdeaCheck =
  | { ok: true; idea: string }
  | { ok: false; code: IdeaErrorCode };

/**
 * The visitor's idea, trimmed, or why it is refused: not a string or blank
 * (idea_empty), more than 280 characters after trimming (idea_too_long), or
 * containing a link (idea_has_url, the Phase 7 topic rule).
 */
export function validateIdea(value: unknown): IdeaCheck {
  if (typeof value !== "string") return { ok: false, code: "idea_empty" };
  const idea = value.trim();
  const check = validateTopic(idea);
  if (check.ok) return { ok: true, idea };
  if (check.reason === "topic-too-long") return { ok: false, code: "idea_too_long" };
  if (check.reason === "topic-has-url") return { ok: false, code: "idea_has_url" };
  return { ok: false, code: "idea_empty" };
}

export type LabDegree = {
  /** Degree to use, or null when none is known yet. Not yet checked against /data. */
  degreeId: string | null;
  /** True when it came from the student persona (the client value was ignored). */
  fromPersona: boolean;
};

/**
 * Degree for a lab request (req 9.1). A student persona with a degree always
 * wins: whatever degree the client sent is ignored, so the lab never trusts
 * the browser for it. Otherwise (plain Phase 7 student, or an author) the
 * client's choice from the degree selector is used, as in Phase 7.
 */
export function resolveLabDegree(
  persona: Pick<Persona, "kind" | "degreeId"> | null | undefined,
  clientDegreeId: unknown,
): LabDegree {
  if (persona?.kind === "student" && persona.degreeId) {
    return { degreeId: persona.degreeId, fromPersona: true };
  }
  if (typeof clientDegreeId === "string" && clientDegreeId.trim()) {
    return { degreeId: clientDegreeId.trim(), fromPersona: false };
  }
  return { degreeId: null, fromPersona: false };
}

export type SuggestErrorCode =
  | IdeaErrorCode
  | "degree_required"
  | "no_session"
  | "not_available"
  | "failed";

/** Result of suggestAction. Task 3.2 adds the `ok: true` branch with the 3 suggestions. */
export type SuggestResult = {
  ok: false;
  code: SuggestErrorCode;
  message: string;
};

const SUGGEST_MESSAGES: Record<SuggestErrorCode, string> = {
  idea_empty: LAB_SUGGEST_COPY.ideaEmpty,
  idea_too_long: LAB_SUGGEST_COPY.ideaTooLong,
  idea_has_url: LAB_SUGGEST_COPY.ideaHasUrl,
  degree_required: LAB_SUGGEST_COPY.degreeRequired,
  no_session: LAB_SUGGEST_COPY.noSession,
  not_available: LAB_SUGGEST_COPY.notAvailable,
  failed: LAB_SUGGEST_COPY.failed,
};

export function suggestError(code: SuggestErrorCode): SuggestResult {
  return { ok: false, code, message: SUGGEST_MESSAGES[code] };
}

export type SuggestInput =
  | { ok: true; idea: string; degreeId: string; fromPersona: boolean }
  | SuggestResult;

/**
 * Checks a Suggest request (untrusted input from a Server Action): a valid
 * idea and a known degree, the degree taken from the persona when it is a
 * student persona. `isKnownDegree` checks the id against /data.
 */
export function checkSuggestInput(
  input: unknown,
  persona: Pick<Persona, "kind" | "degreeId"> | null | undefined,
  isKnownDegree: (id: string) => boolean,
): SuggestInput {
  const body = (typeof input === "object" && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  const idea = validateIdea(body.idea);
  if (!idea.ok) return suggestError(idea.code);
  const { degreeId, fromPersona } = resolveLabDegree(persona, body.degreeId);
  if (!degreeId || !isKnownDegree(degreeId)) return suggestError("degree_required");
  return { ok: true, idea: idea.idea, degreeId, fromPersona };
}
