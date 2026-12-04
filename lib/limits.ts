import { createHash, timingSafeEqual } from "node:crypto";
import { parseNonNegativeInt, parsePositiveInt } from "./env";

// Limit logic for the lab (phase 6, requirement 6.7; phase 8, requirement 10).
// No I/O here: the route supplies the counts. The three numeric limits come
// from server-only environment variables, read through lib/env.ts with
// defaults for missing or invalid values. JUDGE_ACCESS_CODE is read only by
// the server route (requirement 6.8) and passed in as an argument.

/** Default for LAB_DAILY_LIMIT: attempts per student (friend tier) per day. */
export const DEFAULT_STUDENT_DAILY_LIMIT = 10;
/** Default for LAB_JUDGE_DAILY_LIMIT: attempts per judge per day. */
export const DEFAULT_JUDGE_DAILY_LIMIT = 30;
/** Default for DAILY_GLOBAL_CAP: attempts per day across everyone. */
export const DEFAULT_GLOBAL_CAP = 200;

type EnvSource = Record<string, string | undefined>;

export type LabLimits = {
  studentDailyLimit: number;
  judgeDailyLimit: number;
  globalCap: number;
};

/**
 * Reads the three limits. Per-user limits must be 1 or more; the global cap
 * also accepts 0, which closes the lab for everyone (a deliberate kill switch).
 * Anything else falls back to the default (requirement 10.2).
 */
export function readLabLimits(env: EnvSource = process.env): LabLimits {
  return {
    studentDailyLimit: parsePositiveInt(env.LAB_DAILY_LIMIT, DEFAULT_STUDENT_DAILY_LIMIT),
    judgeDailyLimit: parsePositiveInt(env.LAB_JUDGE_DAILY_LIMIT, DEFAULT_JUDGE_DAILY_LIMIT),
    globalCap: parseNonNegativeInt(env.DAILY_GLOBAL_CAP, DEFAULT_GLOBAL_CAP),
  };
}

/** Temporary block: this many rejected inputs inside the window blocks the user. */
export const REJECTION_BLOCK_COUNT = 3;
export const REJECTION_WINDOW_MINUTES = 10;

export type Tier = "friend" | "judge";

export type LimitDecision =
  | { allowed: true }
  | { allowed: false; reason: "user_limit" | "global_cap" | "temp_block" };

/** Daily limit per user for the given tier, from LAB_DAILY_LIMIT / LAB_JUDGE_DAILY_LIMIT. */
export function dailyLimitFor(tier: Tier, env: EnvSource = process.env): number {
  const limits = readLabLimits(env);
  return tier === "judge" ? limits.judgeDailyLimit : limits.studentDailyLimit;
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

/** Parses DAILY_GLOBAL_CAP, falling back to the default on missing or bad values. 0 closes the lab. */
export function parseGlobalCap(raw: string | undefined): number {
  return parseNonNegativeInt(raw, DEFAULT_GLOBAL_CAP);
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

/** Human text for the reset time, always in Europe/Madrid, in the active language. */
export function resetLabel(now: Date = new Date(), locale: "en" | "es" = "en"): string {
  const next = nextMadridMidnight(now);
  const text = new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-GB", {
    timeZone: "Europe/Madrid",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(next);
  return `${text} (Europe/Madrid)`;
}
