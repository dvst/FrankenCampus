// "Act as" logic (Phase 7, requirement 1), kept free of Next.js so it can be
// unit tested. app/actions/act-as.ts binds it to the request's Supabase client.
//
// The visitor's role lives in the database for their anonymous session: the
// act_as() function (migration 20250101000011) replaces the caller's
// association_authors row, so RLS and the existing role lookups keep working.
// Phase 8 (migration 20250101000016) adds an optional degree: act_as(null,
// degree) stores a student persona in demo_personas.
import { isActionId } from "./action-input";
import type { LocalizedMessage, MessageKey } from "./i18n/format";
import {
  AUTHOR_PREFIX as AUTHOR_PERSONA_PREFIX,
  STUDENT_PREFIX as STUDENT_PERSONA_PREFIX,
} from "./persona";

export const STUDENT_VALUE = "student";

export type ActAsResult =
  | { ok: true }
  | ({
      ok: false;
      code: ActAsErrorCode;
    } & LocalizedMessage);

export type ActAsErrorCode = "invalid_input" | "no_session" | "not_found" | "act_as_failed";

/** Dictionary key of each code's message (Phase 8, requirement 5). */
export const ACT_AS_ERRORS: Record<ActAsErrorCode, MessageKey> = {
  invalid_input: "actAs.errors.invalid_input",
  no_session: "actAs.errors.no_session",
  not_found: "actAs.errors.not_found",
  act_as_failed: "actAs.errors.act_as_failed",
};

export function actAsError(code: ActAsErrorCode): ActAsResult {
  return { ok: false, code, messageKey: ACT_AS_ERRORS[code] };
}

const fail = actAsError;

/**
 * Maps the select value to the rpc argument: null for Student, the association
 * id for an author. Returns undefined for anything that is not "student" or a
 * known association id (the value comes from the client, so it is untrusted).
 */
export function toAssociationArg(
  value: unknown,
  knownIds: readonly string[],
): string | null | undefined {
  if (!isActionId(value)) return undefined;
  if (value === STUDENT_VALUE) return null;
  return knownIds.includes(value) ? value : undefined;
}

export type ActAsArgs = { association: string | null; degree: string | null };

/**
 * Phase 8 (req 6.1): maps an Act as value to the act_as() arguments.
 * - "student" -> plain Student (reset), as in Phase 7
 * - "student:<degree>" -> student persona of a known degree
 * - "author:<association>" or a bare association id (Phase 7) -> author
 * Returns undefined for anything else (the value is untrusted).
 */
export function toActAsArgs(
  value: unknown,
  known: { associationIds: readonly string[]; degreeIds: readonly string[] },
): ActAsArgs | undefined {
  if (!isActionId(value)) return undefined;
  if (value.startsWith(STUDENT_PERSONA_PREFIX)) {
    const degree = value.slice(STUDENT_PERSONA_PREFIX.length);
    return known.degreeIds.includes(degree)
      ? { association: null, degree }
      : undefined;
  }
  const prefixed = value.startsWith(AUTHOR_PERSONA_PREFIX);
  const id = prefixed ? value.slice(AUTHOR_PERSONA_PREFIX.length) : value;
  // "author:student" is not an author persona.
  if (prefixed && id === STUDENT_VALUE) return undefined;
  const association = toAssociationArg(id, known.associationIds);
  return association === undefined ? undefined : { association, degree: null };
}

// Minimal slice of the Supabase client used here.
export interface ActAsClient {
  auth: {
    getUser(): Promise<{ data: { user: { id: string } | null } }>;
    signInAnonymously(): Promise<{
      data: { session: unknown | null };
      error: { message: string } | null;
    }>;
  };
  rpc(
    fn: "act_as",
    args: { p_association: string | null; p_degree?: string },
  ): PromiseLike<{ error: { message: string; code?: string } | null }>;
}

function isMissingFunction(error: { message: string; code?: string }): boolean {
  return error.code === "PGRST202" || error.message.includes("Could not find the function");
}

/**
 * Makes sure there is a session (anonymous when there is none), then calls
 * act_as(). Never throws. The database function only touches the caller's own
 * rows (auth.uid()), so the client cannot act on another visitor.
 * `degree` (student persona) is sent only when set, so the Phase 7 call shape
 * stays unchanged for plain Student and author roles.
 */
export async function persistActAs(
  client: ActAsClient,
  association: string | null,
  degree?: string | null,
): Promise<ActAsResult> {
  try {
    const { data } = await client.auth.getUser();
    if (!data.user) {
      const { data: created, error } = await client.auth.signInAnonymously();
      if (error || !created.session) {
        console.error("Act as sign-in failed:", error?.message ?? "no session");
        return fail("no_session");
      }
    }
    const args: { p_association: string | null; p_degree?: string } = {
      p_association: association,
    };
    if (degree) args.p_degree = degree;
    let { error } = await client.rpc("act_as", args);
    // Before migration 20250101000016 only act_as(p_association) exists, and
    // PostgREST answers PGRST202 for the two-argument call. Fall back to the
    // Phase 7 plain Student so the switcher keeps working (without a degree).
    if (error && degree && isMissingFunction(error)) {
      console.error("act_as(p_association, p_degree) is missing; run migration 20250101000016.");
      ({ error } = await client.rpc("act_as", { p_association: association }));
    }
    if (error) {
      if (error.message.includes("invalid_input")) return fail("invalid_input");
      if (error.message.includes("not_found")) return fail("not_found");
      if (error.message.includes("no_session")) return fail("no_session");
      console.error("act_as failed:", error.message);
      return fail("act_as_failed");
    }
    return { ok: true };
  } catch (err) {
    console.error("act_as failed:", err);
    return fail("act_as_failed");
  }
}
