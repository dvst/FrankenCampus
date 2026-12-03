// Health check helpers for GET /api/health (requirements 10.2 and 10.4).
//
// The route reads two different public Supabase sources with the anon key:
// - `creatures`: row count only (head request, no rows returned).
// - `creature_vote_totals`: one row of the vote totals view, which reads the
//   `votes` table through the view owner's rights, so the votes table also
//   sees activity without opening its RLS to `anon`.
// Both are readable by `anon` under the existing RLS policies and grants.

export const HEALTH_CHECKS = ["creatures", "creature_vote_totals"] as const;

export type HealthCheck = (typeof HEALTH_CHECKS)[number];

/** Outcome of one read: true when Supabase answered without an error. */
export type HealthOutcomes = Record<HealthCheck, boolean>;

export type HealthBody =
  | {
      ok: true;
      status: "ok";
      checks: Record<HealthCheck, "ok">;
      ms: number;
    }
  | {
      ok: false;
      status: "error";
      checks: Record<HealthCheck, "ok" | "failed">;
      failed: HealthCheck[];
      ms: number;
    };

/**
 * Builds the response body and HTTP status from the read outcomes.
 * 200 only when every check passed, 503 otherwise. The body never carries
 * provider error messages, only the names of the checks that failed.
 */
export function summarizeHealth(
  outcomes: HealthOutcomes,
  ms: number,
): { status: 200 | 503; body: HealthBody } {
  const failed = HEALTH_CHECKS.filter((name) => outcomes[name] !== true);
  const rounded = Math.round(ms);
  if (failed.length === 0) {
    const checks = Object.fromEntries(
      HEALTH_CHECKS.map((name) => [name, "ok"]),
    ) as Record<HealthCheck, "ok">;
    return {
      status: 200,
      body: { ok: true, status: "ok", checks, ms: rounded },
    };
  }
  const checks = Object.fromEntries(
    HEALTH_CHECKS.map((name) => [name, failed.includes(name) ? "failed" : "ok"]),
  ) as Record<HealthCheck, "ok" | "failed">;
  return {
    status: 503,
    body: { ok: false, status: "error", checks, failed, ms: rounded },
  };
}
