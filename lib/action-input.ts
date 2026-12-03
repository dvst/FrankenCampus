// Input checks for the Server Actions in app/actions/creatures.ts. Server
// Actions are public POST endpoints, so their arguments are untrusted even
// though our own components send them. Kept free of Next.js for unit tests.

/** Longest id accepted (creature ids are slugs of at most ~50 characters). */
export const MAX_ACTION_ID_LENGTH = 128;

/** A non-empty string id of reasonable length, without control characters. */
export function isActionId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_ACTION_ID_LENGTH &&
    !/[\u0000-\u001f\u007f]/.test(value)
  );
}

export type StitchDecision = "accepted" | "declined";

export function isStitchDecision(value: unknown): value is StitchDecision {
  return value === "accepted" || value === "declined";
}
