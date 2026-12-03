import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { resolveRole, type Role, type RoleClient } from "@/lib/role";

/**
 * Role of the user making this request, decided on the server. Deduplicated
 * per request with React `cache`, so the menu and the role badge share one
 * lookup. Reads cookies, so callers must sit inside a <Suspense> boundary.
 */
export const getRole = cache(async (): Promise<Role> => {
  const supabase = await createClient();
  return resolveRole(supabase as unknown as RoleClient);
});
