import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();
  return resolveViewer(supabase as unknown as RoleClient);
});

export async function getRole(): Promise<Role> {
  return (await getViewer()).role;
}
