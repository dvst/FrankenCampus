import { createHash, timingSafeEqual } from "node:crypto";

// Pure limit logic for the lab (phase 6, requirement 6.7). No I/O here: the
// route supplies counts and the environment values, so everything is
// unit-testable. JUDGE_ACCESS_CODE and DAILY_GLOBAL_CAP are read only by the
// server route (requirement 6.8) and passed in as arguments.

export const FRIEND_DAILY_LIMIT = 3;
export const JUDGE_DAILY_LIMIT = 30;
export const DEFAULT_GLOBAL_CAP = 200;

/** Temporary block: this many rejected inputs inside the window blocks the user. */
export const REJECTION_BLOCK_COUNT = 3;
export const REJECTION_WINDOW_MINUTES = 10;

export type Tier = "friend" | "judge";

export type LimitDecision =
  | { allowed: true }
  | { allowed: false; reason: "user_limit" | "global_cap" | "temp_block" };

/** Daily limit per user for the given tier. */
export function dailyLimitFor(tier: Tier): number {
  return tier === "judge" ? JUDGE_DAILY_LIMIT : FRIEND_DAILY_LIMIT;
}

/**
 * Compares the supplied code with the configured one without leaking timing.
 * An unset or empty configured code never matches, so judge mode stays off.
 */
export function isJudgeCode(
  supplied: string | null | undefined,
  configured: string | null | undefined,
): boolean {
  const expected = configured?.trim();
  const given = supplied?.trim();
  if (!expected || !given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Parses DAILY_GLOBAL_CAP, falling back to the default on missing or bad values. */
export function parseGlobalCap(raw: string | undefined): number {
  const n = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_GLOBAL_CAP;
}

/**
 * Decides whether one more attempt is allowed. Order matters: a temporary block
 * wins, then the global cap (applies to everyone, judges included), then the
 * per-user tier limit.
 */
export function decideLimits(input: {
  tier: Tier;
  userAttemptsToday: number;
  globalAttemptsToday: number;
  globalCap: number;
  recentRejections: number;
}): LimitDecision {
  if (input.recentRejections >= REJECTION_BLOCK_COUNT) {
    return { allowed: false, reason: "temp_block" };
  }
  if (input.globalAttemptsToday >= input.globalCap) {
    return { allowed: false, reason: "global_cap" };
  }
  if (input.userAttemptsToday >= dailyLimitFor(input.tier)) {
    return { allowed: false, reason: "user_limit" };
  }
  return { allowed: true };
}

/**
 * Re-check after the attempt row is inserted, with counts that include it.
 * Two parallel requests can both pass `decideLimits` before either insert
 * lands; this catches them, so the limits hold under concurrency. When it
 * returns true the route removes its own row and refuses, which errs on the
 * side of refusing (concurrent racers may all be refused).
 */
export function exceedsLimitsAfterInsert(input: {
  tier: Tier;
  userAttemptsToday: number;
  globalAttemptsToday: number;
  globalCap: number;
}): boolean {
  return (
    input.userAttemptsToday > dailyLimitFor(input.tier) ||
    input.globalAttemptsToday > input.globalCap
  );
}

/** Attempts left for the user, also zero when the global cap is already reached. */
export function remainingFor(input: {
  tier: Tier;
  userAttemptsToday: number;
  globalAttemptsToday: number;
  globalCap: number;
}): number {
  if (input.globalAttemptsToday >= input.globalCap) return 0;
  const left = dailyLimitFor(input.tier) - input.userAttemptsToday;
  const globalLeft = input.globalCap - input.globalAttemptsToday;
  return Math.max(0, Math.min(left, globalLeft));
}

function madridParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute") };
}

/** The instant of the next Madrid midnight, when the daily limits reset. */
export function nextMadridMidnight(now: Date = new Date()): Date {
  const { y, m, d } = madridParts(now);
  const target = new Date(Date.UTC(y, m - 1, d + 1));
  // Madrid is UTC+1 or UTC+2; pick the offset whose local time is 00:00 on the next day.
  for (const offsetHours of [2, 1]) {
    const candidate = new Date(target.getTime() - offsetHours * 3_600_000);
    const p = madridParts(candidate);
    if (p.h === 0 && p.min === 0 && p.d === target.getUTCDate()) return candidate;
  }
  return new Date(target.getTime() - 3_600_000);
}

/** Human text for the reset time, always in Europe/Madrid. */
export function resetLabel(now: Date = new Date()): string {
  const next = nextMadridMidnight(now);
  const text = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(next);
  return `${text} (Europe/Madrid)`;
}
