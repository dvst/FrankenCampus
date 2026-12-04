import type { createAdminClient } from "@/lib/supabase/admin";
import {
  REJECTION_WINDOW_MINUTES,
  decideLimits,
  exceedsLimitsAfterInsert,
  remainingFor,
  type Tier,
} from "./limits";

// Lab attempt bookkeeping shared by the Phase 7 lab route (app/api/lab) and
// the Phase 8 Suggest action (app/actions/lab-suggest.ts), so both count and
// enforce the limits of lib/limits.ts the same way. Server only: every call
// takes the service-role client (lab_attempts and lab_rejections have no
// client policies).

export type AdminClient = ReturnType<typeof createAdminClient>;

/** Today's calendar date in Europe/Madrid, as YYYY-MM-DD (matches lab_attempts.attempt_day). */
export function madridToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export type Counts = {
  userAttemptsToday: number;
  globalAttemptsToday: number;
  recentRejections: number;
};

/** Global count only, for a visitor who has no session yet (no own attempts). */
export async function loadGlobalCount(admin: AdminClient): Promise<Counts> {
  const { count, error } = await admin
    .from("lab_attempts")
    .select("id", { count: "exact", head: true })
    .eq("attempt_day", madridToday());
  if (error) throw new Error(`Could not count attempts: ${error.message}`);
  return { userAttemptsToday: 0, globalAttemptsToday: count ?? 0, recentRejections: 0 };
}

export async function loadCounts(admin: AdminClient, userId: string): Promise<Counts> {
  const day = madridToday();
  const since = new Date(
    Date.now() - REJECTION_WINDOW_MINUTES * 60_000,
  ).toISOString();
  const [user, all, rejected] = await Promise.all([
    admin
      .from("lab_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("attempt_day", day),
    admin
      .from("lab_attempts")
      .select("id", { count: "exact", head: true })
      .eq("attempt_day", day),
    admin
      .from("lab_rejections")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since),
  ]);
  const error = user.error ?? all.error ?? rejected.error;
  if (error) throw new Error(`Could not count attempts: ${error.message}`);
  return {
    userAttemptsToday: user.count ?? 0,
    globalAttemptsToday: all.count ?? 0,
    recentRejections: rejected.count ?? 0,
  };
}

/** Today's attempt counts for the user and for everyone, read after an insert. */
export async function loadDayCounts(
  admin: AdminClient,
  userId: string,
): Promise<{ userAttemptsToday: number; globalAttemptsToday: number }> {
  const day = madridToday();
  const [user, all] = await Promise.all([
    admin
      .from("lab_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("attempt_day", day),
    admin
      .from("lab_attempts")
      .select("id", { count: "exact", head: true })
      .eq("attempt_day", day),
  ]);
  const error = user.error ?? all.error;
  if (error) throw new Error(`Could not count attempts: ${error.message}`);
  return { userAttemptsToday: user.count ?? 0, globalAttemptsToday: all.count ?? 0 };
}

export async function recordRejection(admin: AdminClient, userId: string) {
  const { error } = await admin.from("lab_rejections").insert({ user_id: userId });
  if (error) console.error("[lab] rejection log failed", error);
}

export type AttemptReservation =
  | { ok: true; attemptId: string; remaining: number }
  | { ok: false; code: "rate_limited" | "limit_reached" | "failed"; remaining: number };

/**
 * Uses one lab attempt, with the same steps as the Phase 7 route:
 * 1. decideLimits (temporary block, global cap, tier limit);
 * 2. insert the attempt as "failed", so a crash still counts;
 * 3. re-check with counts that include the new row, so parallel requests
 *    cannot slip past the limits together; when over, the row is removed and
 *    the request refused. If the re-check itself fails the row is kept and the
 *    request refused: the attempt is spent rather than risking a bypass.
 * `remaining` is the count after this attempt when ok.
 */
export async function reserveLabAttempt(
  admin: AdminClient,
  userId: string,
  options: { tier: Tier; counts: Counts; globalCap: number },
): Promise<AttemptReservation> {
  const { tier, counts, globalCap } = options;
  const remaining = remainingFor({ tier, ...counts, globalCap });
  const decision = decideLimits({ tier, ...counts, globalCap });
  if (!decision.allowed) {
    return {
      ok: false,
      code: decision.reason === "temp_block" ? "rate_limited" : "limit_reached",
      remaining,
    };
  }
  const { data: attempt, error: attemptError } = await admin
    .from("lab_attempts")
    .insert({ user_id: userId, status: "failed" })
    .select("id")
    .single();
  if (attemptError || !attempt) {
    console.error("[lab] attempt insert failed", attemptError);
    return { ok: false, code: "failed", remaining };
  }
  try {
    const after = await loadDayCounts(admin, userId);
    if (exceedsLimitsAfterInsert({ tier, ...after, globalCap })) {
      const { error } = await admin.from("lab_attempts").delete().eq("id", attempt.id);
      if (error) console.error("[lab] attempt rollback failed", error);
      const left = remainingFor({
        tier,
        userAttemptsToday: Math.max(0, after.userAttemptsToday - 1),
        globalAttemptsToday: Math.max(0, after.globalAttemptsToday - 1),
        globalCap,
      });
      return { ok: false, code: "limit_reached", remaining: left };
    }
  } catch (e) {
    console.error("[lab] limit re-check failed", e);
    return { ok: false, code: "failed", remaining: Math.max(0, remaining - 1) };
  }
  return { ok: true, attemptId: attempt.id as string, remaining: Math.max(0, remaining - 1) };
}

/** Sets the final status of an attempt row (logging only; it counts either way). */
export async function finishLabAttempt(
  admin: AdminClient,
  attemptId: string,
  status: "ok" | "rejected" | "failed",
) {
  const { error } = await admin.from("lab_attempts").update({ status }).eq("id", attemptId);
  if (error) console.error("[lab] attempt update failed", error);
}
