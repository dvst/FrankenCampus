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
  derivePersona,
  readPersonaRow,
  type Persona,
  type PersonaRowClient,
} from "@/lib/persona";
import { getLocale } from "@/lib/i18n/server";
import { createT } from "@/lib/i18n/translate";
import { getPersonaOptions } from "@/lib/persona-catalog";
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

/**
 * Phase 8 (req 6.2, 6.3): the visitor's persona, `{ kind, degreeId?,
 * associationId?, label }`. The role comes from getViewer; the student's
 * degree comes from demo_personas. If that table is missing (migration not
 * applied) or the lookup fails, this is the Phase 7 role without a degree.
 * Authors skip the demo_personas query: association_authors already names
 * their association. Same per-request dedupe and Suspense rule as getViewer.
 */
export const getPersona = cache(async (): Promise<Persona> => {
  const viewer = await getViewer();
  let row = null;
  if (viewer.role !== "author") {
    const supabase = await createClient();
    row = await readPersonaRow(supabase as unknown as PersonaRowClient);
  }
  // Labels in the active language (Phase 8, requirement 5).
  const locale = await getLocale();
  return derivePersona(viewer, row, getPersonaOptions(locale), createT(locale));
});

/** Session kind for the Log out / Sign in entry; same cookie lookup rules. */
export const getSessionKind = cache(async (): Promise<SessionKind> => {
  await connection();
  const supabase = await createClient();
  return resolveSessionKind(supabase as unknown as SessionKindClient);
});

/** Derived from the persona, so the role and the pill always agree. */
export async function getRole(): Promise<Role> {
  return (await getPersona()).kind;
}
