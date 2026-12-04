// Role of the current user (requirement 4.4): "author" when the user has a row
// in association_authors, otherwise "student". Kept free of Next.js so it can
// be unit tested; lib/get-role.ts binds it to the request's Supabase client.
//
// `resolveViewer` and `stitchAccess` only drive what the UI shows. Writes are
// re-checked by `checkAuthorOf` in the Server Action and again by RLS and the
// respond_to_creature database function, never by a value from the client.
import type { CreatureStatus } from "./types";

export type Role = "student" | "author";

/** The role plus the associations the user is an author of. */
export type Viewer = { role: Role; associationIds: string[] };

const STUDENT: Viewer = { role: "student", associationIds: [] };

type Claims = { sub?: string; is_anonymous?: boolean };

type Rows = PromiseLike<{
  data: { association_id?: unknown }[] | null;
  error: { message: string } | null;
}>;

// Minimal slice of the Supabase client used by resolveViewer.
export interface RoleClient {
  auth: {
    getClaims(): Promise<{
      data: { claims: Claims } | null;
      error: unknown;
    }>;
  };
  from(table: "association_authors"): {
    select(columns: "association_id"): {
      eq(column: "user_id", value: string): Rows;
    };
  };
}

/**
 * Never throws: any failure falls back to "student", the role with fewer
 * options, so a Supabase hiccup cannot break the top bar or show author UI.
 */
export async function resolveViewer(client: RoleClient): Promise<Viewer> {
  try {
    // getClaims verifies the JWT (locally with asymmetric keys, otherwise
    // through Supabase Auth) and makes no request when there is no session.
    const { data, error } = await client.auth.getClaims();
    const claims = data?.claims;
    // Anonymous sessions can hold a role too: the "Act as" switcher (Phase 7)
    // stores it in association_authors for the visitor's anonymous user.
    if (error || !claims?.sub) return STUDENT;
    // RLS already limits rows to the caller; the filter keeps it explicit.
    const { data: rows, error: queryError } = await client
      .from("association_authors")
      .select("association_id")
      .eq("user_id", claims.sub);
    if (queryError) {
      console.error("Role lookup failed:", queryError.message);
      return STUDENT;
    }
    const associationIds = [
      ...new Set(
        (rows ?? [])
          .map((r) => r.association_id)
          .filter((id): id is string => typeof id === "string"),
      ),
    ];
    return associationIds.length > 0
      ? { role: "author", associationIds }
      : STUDENT;
  } catch (err) {
    console.error("Role lookup failed:", err);
    return STUDENT;
  }
}

export async function resolveRole(client: RoleClient): Promise<Role> {
  return (await resolveViewer(client)).role;
}

/** Stages in which associations can accept or decline a creature. */
export function isOpenForResponses(status: CreatureStatus): boolean {
  return status === "voted" || status === "stitching";
}

export type StitchAccess =
  // The stage does not take responses, so there is no action to show.
  | { kind: "none" }
  | { kind: "allowed"; associationIds: string[] }
  | { kind: "denied"; reason: "student" | "other_association" };

/**
 * What the viewer may do about stitching this creature (requirement 4.3).
 * Authors may only respond for their own associations that are part of it.
 */
export function stitchAccess(
  viewer: Viewer,
  creature: { status: CreatureStatus; associationIds: readonly string[] },
): StitchAccess {
  if (!isOpenForResponses(creature.status)) return { kind: "none" };
  if (viewer.role !== "author") return { kind: "denied", reason: "student" };
  const mine = viewer.associationIds.filter((id) =>
    creature.associationIds.includes(id),
  );
  return mine.length > 0
    ? { kind: "allowed", associationIds: mine }
    : { kind: "denied", reason: "other_association" };
}

// Minimal slice of the Supabase client used by checkAuthorOf.
export interface AuthorCheckClient {
  auth: {
    getUser(): Promise<{
      data: { user: { id: string; is_anonymous?: boolean } | null };
      error: unknown;
    }>;
  };
  from(table: "association_authors"): {
    select(columns: "association_id"): {
      eq(
        column: "user_id",
        value: string,
      ): {
        eq(
          column: "association_id",
          value: string,
        ): {
          limit(count: number): Rows;
        };
      };
    };
  };
}

export type AuthorCheck =
  | { ok: true; userId: string }
  | { ok: false; code: "no_session" | "not_author" | "check_failed" };

/**
 * Server-side re-check before every author write: the caller must have an
 * association_authors row for `associationId` (anonymous "Act as" sessions
 * included; students have no row). Uses getUser(), which verifies the token
 * with Supabase Auth instead of trusting the cookie contents. Never throws.
 */
export async function checkAuthorOf(
  client: AuthorCheckClient,
  associationId: string,
): Promise<AuthorCheck> {
  try {
    const { data, error } = await client.auth.getUser();
    const user = data.user;
    // Anonymous sessions are allowed: the "Act as" switcher gives a visitor an
    // association_authors row. The row below is the only proof of the role.
    if (error || !user) {
      return { ok: false, code: "no_session" };
    }
    const { data: rows, error: queryError } = await client
      .from("association_authors")
      .select("association_id")
      .eq("user_id", user.id)
      .eq("association_id", associationId)
      .limit(1);
    if (queryError) {
      console.error("Author check failed:", queryError.message);
      return { ok: false, code: "check_failed" };
    }
    return rows && rows.length > 0
      ? { ok: true, userId: user.id }
      : { ok: false, code: "not_author" };
  } catch (err) {
    console.error("Author check failed:", err);
    return { ok: false, code: "check_failed" };
  }
}
