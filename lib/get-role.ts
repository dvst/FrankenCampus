import "server-only";

import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  resolveSessionKind,
  type SessionKind,
  type SessionKindClient,
} from "@/lib/auth-state";
import {
  resolveViewer,
  type Role,
  type RoleClient,
  type Viewer,
} from "@/lib/role";

/**
 * Role and author memberships of the user making this request, decided on the
 * server from association_authors (requirement 4.4). Deduplicated per request
 * with React `cache`, so the menu, the role badge and page actions share one
 * lookup. Reads cookies, so callers must sit inside a <Suspense> boundary.
 */
export const getViewer = cache(async (): Promise<Viewer> => {
  await connection();
  const supabase = await createClient();
  return resolveViewer(supabase as unknown as RoleClient);
});

/** Session kind for the Log out / Sign in entry; same cookie lookup rules. */
export const getSessionKind = cache(async (): Promise<SessionKind> => {
  await connection();
  const supabase = await createClient();
  return resolveSessionKind(supabase as unknown as SessionKindClient);
});

export async function getRole(): Promise<Role> {
  return (await getViewer()).role;
}
