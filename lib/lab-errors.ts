// Typed errors of the student lab (requirement 6.5). Shared by the server
// (lib/bedrock.ts, app/api/lab/route.ts) and the lab UI (LabBanner), so it has
// no server-only imports. Each code maps to one themed banner (lab.errors.* in
// messages/*.json).
import type { LocalizedMessage } from "./i18n/format";

export const LAB_ERROR_CODES = [
  "model_unavailable",
  "rate_limited",
  "invalid_output",
  "input_rejected",
  "limit_reached",
] as const;

export type LabErrorCode = (typeof LAB_ERROR_CODES)[number];

/**
 * Codes that fall back to demo mode (requirement 6.6): the model cannot answer
 * (unavailable or throttled) or the daily limit is reached. Invalid output and
 * rejected input do not: the student can retry or rephrase.
 */
export const DEMO_FALLBACK_CODES: readonly LabErrorCode[] = [
  "model_unavailable",
  "rate_limited",
  "limit_reached",
];

export function isLabErrorCode(value: unknown): value is LabErrorCode {
  return (
    typeof value === "string" &&
    (LAB_ERROR_CODES as readonly string[]).includes(value)
  );
}

export function fallsBackToDemo(code: LabErrorCode): boolean {
  return DEMO_FALLBACK_CODES.includes(code);
}

/**
 * Typed error for the lab. `message` is for server logs only; the UI shows the
 * themed copy for `code`, never this message or a provider message.
 */
export class LabError extends Error {
  readonly code: LabErrorCode;
  constructor(code: LabErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "LabError";
    this.code = code;
  }
}

export function isLabError(e: unknown): e is LabError {
  return e instanceof LabError;
}

/** Failure kind of one model attempt, as logged by runModelAttempts. */
export type AttemptFailure = "throttled" | "timeout" | "invalid_json" | "error";

/**
 * Code for a sequence where every attempt failed:
 * - every attempt returned invalid output → invalid_output (the model answers,
 *   just not in the schema; a retry may work);
 * - every attempt was throttled → rate_limited;
 * - anything else (errors, timeouts, a mix) → model_unavailable.
 */
export function codeForFailedAttempts(
  outcomes: readonly AttemptFailure[],
): LabErrorCode {
  if (outcomes.length > 0 && outcomes.every((o) => o === "invalid_json")) {
    return "invalid_output";
  }
  if (outcomes.length > 0 && outcomes.every((o) => o === "throttled")) {
    return "rate_limited";
  }
  return "model_unavailable";
}

/**
 * Body of a typed lab error response: `{ ok: false, code }` plus the
 * dictionary key (and values) of the detail the banner shows; the browser
 * translates it into the active language (Phase 8, requirement 5).
 */
export type LabErrorBody = {
  ok: false;
  code: LabErrorCode;
  /** Same as `code`; kept for clients written before phase 6. */
  error: LabErrorCode;
} & LocalizedMessage;

export function labErrorBody(code: LabErrorCode, message: LocalizedMessage): LabErrorBody {
  return {
    ok: false,
    code,
    error: code,
    messageKey: message.messageKey,
    ...(message.messageVars ? { messageVars: message.messageVars } : {}),
  };
}
