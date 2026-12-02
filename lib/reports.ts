import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Reports live in creature_reports, which has RLS enabled, no client policies
// and no privileges for anon/authenticated. Everything here runs on the server
// with the service-role client, scoped to the user id from the session.

export type ReportResult =
  | { ok: true; alreadyReported: boolean }
  | { ok: false; reason: "no-session" | "not-found" | "server-error" };

async function getUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user.id;
}

/**
 * Records one report for the current user. The database trigger hides the
 * creature in the same insert when it reaches 3 reports. A duplicate report
 * (unique violation on the primary key) is not an error: it reports
 * `alreadyReported: true`.
 */
export async function reportCreature(creatureId: string): Promise<ReportResult> {
  const userId = await getUserId();
  if (!userId) return { ok: false, reason: "no-session" };

  const admin = createAdminClient();
  const { error } = await admin
    .from("creature_reports")
    .insert({ creature_id: creatureId, user_id: userId });
  if (!error) return { ok: true, alreadyReported: false };
  if (error.code === "23505") return { ok: true, alreadyReported: true };
  if (error.code === "23503") return { ok: false, reason: "not-found" };
  console.error("[report] insert failed", error);
  return { ok: false, reason: "server-error" };
}

/** True when the current user has already reported this creature. */
export async function hasReported(creatureId: string): Promise<boolean> {
  const userId = await getUserId();
  if (!userId) return false;
  const { data, error } = await createAdminClient()
    .from("creature_reports")
    .select("creature_id")
    .eq("creature_id", creatureId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load your report: ${error.message}`);
  return data !== null;
}
