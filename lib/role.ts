// Role of the current user (requirement 4.4): "author" when the user has a row
// in association_authors, otherwise "student". Kept free of Next.js so it can
// be unit tested; lib/get-role.ts binds it to the request's Supabase client.
//
// This only drives what the UI shows. Permissions are still enforced by RLS
// and by the server actions, never by this value on the client.

export type Role = "student" | "author";

type Claims = { sub?: string; is_anonymous?: boolean };

// Minimal slice of the Supabase client used here.
export interface RoleClient {
  auth: {
    getClaims(): Promise<{
      data: { claims: Claims } | null;
      error: unknown;
    }>;
  };
  from(table: "association_authors"): {
    select(columns: string): {
      eq(
        column: "user_id",
        value: string,
      ): {
        limit(count: number): PromiseLike<{
          data: unknown[] | null;
          error: { message: string } | null;
        }>;
      };
    };
  };
}

/**
 * Never throws: any failure falls back to "student", the role with fewer
 * options, so a Supabase hiccup cannot break the top bar or show author UI.
 */
export async function resolveRole(client: RoleClient): Promise<Role> {
  try {
    // getClaims verifies the JWT (locally with asymmetric keys, otherwise
    // through Supabase Auth) and makes no request when there is no session.
    const { data, error } = await client.auth.getClaims();
    const claims = data?.claims;
    if (error || !claims?.sub || claims.is_anonymous) return "student";
    // RLS already limits rows to the caller; the filter keeps it explicit.
    const { data: rows, error: queryError } = await client
      .from("association_authors")
      .select("association_id")
      .eq("user_id", claims.sub)
      .limit(1);
    if (queryError) {
      console.error("Role lookup failed:", queryError.message);
      return "student";
    }
    return rows && rows.length > 0 ? "author" : "student";
  } catch (err) {
    console.error("Role lookup failed:", err);
    return "student";
  }
}
