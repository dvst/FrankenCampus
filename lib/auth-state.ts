// What the top bar shows for the current session (Phase 7, requirement 4.1).
// Kept free of Next.js so it can be unit tested; lib/get-role.ts binds it to
// the request's Supabase client.

/** "none": no session. "anonymous": plain anonymous session. "user": any other. */
export type SessionKind = "none" | "anonymous" | "user";

export interface SessionKindClient {
  auth: {
    getClaims(): Promise<{
      data: { claims: { sub?: string; is_anonymous?: boolean } } | null;
      error: unknown;
    }>;
  };
}

/** Never throws: any failure counts as "none", which shows "Sign in". */
export async function resolveSessionKind(
  client: SessionKindClient,
): Promise<SessionKind> {
  try {
    const { data, error } = await client.auth.getClaims();
    const claims = data?.claims;
    if (error || !claims?.sub) return "none";
    return claims.is_anonymous ? "anonymous" : "user";
  } catch {
    return "none";
  }
}
