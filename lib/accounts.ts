// Feature flag for real accounts (email sign-in and association invite codes).
// Phase 7 replaces them with the "Act as" demo role switcher, so the flow stays
// in the code but is hidden unless ENABLE_ACCOUNTS is exactly "true".
// Server only: never read this in client code (no NEXT_PUBLIC_ prefix).

export function accountsEnabled(
  source: Record<string, string | undefined> = process.env,
): boolean {
  return source.ENABLE_ACCOUNTS?.trim().toLowerCase() === "true";
}
