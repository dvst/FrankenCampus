import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_GLOBAL_CAP,
  FRIEND_DAILY_LIMIT,
  JUDGE_DAILY_LIMIT,
  decideLimits,
  dailyLimitFor,
  exceedsLimitsAfterInsert,
  isJudgeCode,
  nextMadridMidnight,
  parseGlobalCap,
  remainingFor,
  resetLabel,
} from "./limits";

const base = { globalAttemptsToday: 0, globalCap: 100, recentRejections: 0 };

describe("decideLimits", () => {
  it("friends stop at 3", () => {
    expect(decideLimits({ ...base, tier: "friend", userAttemptsToday: 2 }).allowed).toBe(true);
    expect(decideLimits({ ...base, tier: "friend", userAttemptsToday: 3 })).toEqual({
      allowed: false,
      reason: "user_limit",
    });
  });

  it("judges continue past 3 and stop at 30", () => {
    expect(decideLimits({ ...base, tier: "judge", userAttemptsToday: 3 }).allowed).toBe(true);
    expect(decideLimits({ ...base, tier: "judge", userAttemptsToday: 29 }).allowed).toBe(true);
    expect(decideLimits({ ...base, tier: "judge", userAttemptsToday: 30 })).toEqual({
      allowed: false,
      reason: "user_limit",
    });
  });

  it("the global cap stops everyone, judges included", () => {
    const capped = { ...base, globalAttemptsToday: 100, userAttemptsToday: 0 };
    for (const tier of ["friend", "judge"] as const) {
      expect(decideLimits({ ...capped, tier })).toEqual({
        allowed: false,
        reason: "global_cap",
      });
    }
  });

  it("several recent rejections cause a temporary block", () => {
    expect(
      decideLimits({ ...base, tier: "judge", userAttemptsToday: 0, recentRejections: 3 }),
    ).toEqual({ allowed: false, reason: "temp_block" });
    expect(
      decideLimits({ ...base, tier: "friend", userAttemptsToday: 0, recentRejections: 2 }).allowed,
    ).toBe(true);
  });
});

describe("remainingFor", () => {
  it("reports the tier limit minus attempts, bounded by the global cap", () => {
    expect(remainingFor({ ...base, tier: "friend", userAttemptsToday: 1 })).toBe(2);
    expect(remainingFor({ ...base, tier: "judge", userAttemptsToday: 1 })).toBe(29);
    expect(
      remainingFor({ tier: "judge", userAttemptsToday: 0, globalAttemptsToday: 98, globalCap: 100 }),
    ).toBe(2);
    expect(
      remainingFor({ tier: "friend", userAttemptsToday: 0, globalAttemptsToday: 100, globalCap: 100 }),
    ).toBe(0);
  });
});

describe("isJudgeCode", () => {
  it("accepts only the exact configured code", () => {
    expect(isJudgeCode("open-sesame", "open-sesame")).toBe(true);
    expect(isJudgeCode("wrong", "open-sesame")).toBe(false);
  });
  it("is off when the code is unset or empty", () => {
    expect(isJudgeCode("anything", undefined)).toBe(false);
    expect(isJudgeCode("", "")).toBe(false);
    expect(isJudgeCode(null, "open-sesame")).toBe(false);
  });
});

describe("parseGlobalCap", () => {
  it("uses the value, or 200 when missing or invalid", () => {
    expect(parseGlobalCap("150")).toBe(150);
    expect(parseGlobalCap(undefined)).toBe(200);
    expect(parseGlobalCap("")).toBe(200);
    expect(parseGlobalCap("abc")).toBe(200);
    expect(parseGlobalCap("-5")).toBe(200);
  });
});

describe("exceedsLimitsAfterInsert", () => {
  const after = { globalAttemptsToday: 1, globalCap: 200 };
  it("allows the row that reaches the limit exactly", () => {
    expect(exceedsLimitsAfterInsert({ ...after, tier: "friend", userAttemptsToday: 3 })).toBe(false);
    expect(exceedsLimitsAfterInsert({ ...after, tier: "judge", userAttemptsToday: 30 })).toBe(false);
  });
  it("flags a row that a parallel request pushed past a limit", () => {
    expect(exceedsLimitsAfterInsert({ ...after, tier: "friend", userAttemptsToday: 4 })).toBe(true);
    expect(exceedsLimitsAfterInsert({ ...after, tier: "judge", userAttemptsToday: 31 })).toBe(true);
    expect(
      exceedsLimitsAfterInsert({ tier: "judge", userAttemptsToday: 1, globalAttemptsToday: 201, globalCap: 200 }),
    ).toBe(true);
  });
});

describe("nextMadridMidnight", () => {
  it("is 22:00 UTC in summer (UTC+2)", () => {
    expect(nextMadridMidnight(new Date("2025-07-10T12:00:00Z")).toISOString()).toBe(
      "2025-07-10T22:00:00.000Z",
    );
  });
  it("is 23:00 UTC in winter (UTC+1)", () => {
    expect(nextMadridMidnight(new Date("2025-12-10T12:00:00Z")).toISOString()).toBe(
      "2025-12-10T23:00:00.000Z",
    );
  });
  it("labels the reset in Europe/Madrid", () => {
    expect(resetLabel(new Date("2025-12-10T12:00:00Z"))).toContain("Europe/Madrid");
    expect(resetLabel(new Date("2025-12-10T12:00:00Z"))).toContain("00:00");
  });
});

// Phase 6 additions (requirement 6.7). The route reads JUDGE_ACCESS_CODE and
// DAILY_GLOBAL_CAP from process.env and passes them to these pure functions;
// the helpers below do the same, with the env saved and restored per test.
// The codes are fake test values.
describe("limits with the server environment", () => {
  const KEYS = ["JUDGE_ACCESS_CODE", "DAILY_GLOBAL_CAP"] as const;
  let saved: Record<string, string | undefined>;

  beforeEach(() => {
    saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
    for (const k of KEYS) delete process.env[k];
  });
  afterEach(() => {
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  // Same steps as resolveTier and globalCap in app/api/lab/route.ts.
  const tierFor = (supplied: string | null) =>
    isJudgeCode(supplied, process.env.JUDGE_ACCESS_CODE) ? "judge" : "friend";
  const cap = () => parseGlobalCap(process.env.DAILY_GLOBAL_CAP);
  const decide = (supplied: string | null, used: number, globalUsed = 0) =>
    decideLimits({
      tier: tierFor(supplied),
      userAttemptsToday: used,
      globalAttemptsToday: globalUsed,
      globalCap: cap(),
      recentRejections: 0,
    });

  it("tier limits are 3 for friends and 30 for judges", () => {
    expect(FRIEND_DAILY_LIMIT).toBe(3);
    expect(JUDGE_DAILY_LIMIT).toBe(30);
    expect(dailyLimitFor("friend")).toBe(3);
    expect(dailyLimitFor("judge")).toBe(30);
  });

  it("a friend is allowed with 2 used and blocked with 3 used", () => {
    expect(decide(null, 2)).toEqual({ allowed: true });
    expect(decide(null, 3)).toEqual({ allowed: false, reason: "user_limit" });
  });

  it("the right judge code gives 30: allowed with 29 used, blocked with 30", () => {
    process.env.JUDGE_ACCESS_CODE = "fake-judge-code";
    expect(tierFor("fake-judge-code")).toBe("judge");
    expect(decide("fake-judge-code", 29)).toEqual({ allowed: true });
    expect(decide("fake-judge-code", 30)).toEqual({ allowed: false, reason: "user_limit" });
  });

  it("a wrong judge code falls back to the friend tier", () => {
    process.env.JUDGE_ACCESS_CODE = "fake-judge-code";
    for (const wrong of ["fake-judge-cod", "FAKE-JUDGE-CODE", "fake-judge-code!", "x"]) {
      expect(tierFor(wrong)).toBe("friend");
    }
    expect(decide("wrong", 3)).toEqual({ allowed: false, reason: "user_limit" });
  });

  it("ignores surrounding whitespace on both sides", () => {
    process.env.JUDGE_ACCESS_CODE = " fake-judge-code\n";
    expect(tierFor("  fake-judge-code ")).toBe("judge");
  });

  it("judge mode is off when JUDGE_ACCESS_CODE is unset, empty or blank, whatever the user sends", () => {
    for (const configured of [undefined, "", "   "]) {
      if (configured === undefined) delete process.env.JUDGE_ACCESS_CODE;
      else process.env.JUDGE_ACCESS_CODE = configured;
      for (const supplied of [null, "", "   ", "anything"]) {
        expect(tierFor(supplied)).toBe("friend");
      }
    }
  });

  it("codes of different lengths are compared without throwing", () => {
    process.env.JUDGE_ACCESS_CODE = "fake-judge-code";
    expect(() => isJudgeCode("a", process.env.JUDGE_ACCESS_CODE)).not.toThrow();
    expect(() => isJudgeCode("x".repeat(10_000), process.env.JUDGE_ACCESS_CODE)).not.toThrow();
    expect(isJudgeCode("x".repeat(10_000), process.env.JUDGE_ACCESS_CODE)).toBe(false);
    expect(isJudgeCode("ñandú-código", "ñandú-código")).toBe(true);
  });

  it("the global cap defaults to 200 and stops friends and judges at the boundary", () => {
    process.env.JUDGE_ACCESS_CODE = "fake-judge-code";
    expect(cap()).toBe(DEFAULT_GLOBAL_CAP);
    expect(DEFAULT_GLOBAL_CAP).toBe(200);
    for (const code of [null, "fake-judge-code"]) {
      expect(decide(code, 0, 199)).toEqual({ allowed: true });
      expect(decide(code, 0, 200)).toEqual({ allowed: false, reason: "global_cap" });
    }
  });

  it("a configured cap is honoured for judges too", () => {
    process.env.JUDGE_ACCESS_CODE = "fake-judge-code";
    process.env.DAILY_GLOBAL_CAP = "250";
    expect(decide("fake-judge-code", 0, 249)).toEqual({ allowed: true });
    expect(decide("fake-judge-code", 0, 250)).toEqual({ allowed: false, reason: "global_cap" });
  });

  it.each([
    ["unset", undefined, 200],
    ["empty", "", 200],
    ["not a number", "abc", 200],
    ["negative", "-1", 200],
    ["zero, which closes the lab", "0", 0],
    ["a valid value", "250", 250],
    ["a value with spaces", " 120 ", 120],
  ])("DAILY_GLOBAL_CAP %s -> %d", (_label, raw, expected) => {
    if (raw === undefined) delete process.env.DAILY_GLOBAL_CAP;
    else process.env.DAILY_GLOBAL_CAP = raw;
    expect(cap()).toBe(expected);
  });

  it("a cap of 0 stops everyone, judges included", () => {
    process.env.JUDGE_ACCESS_CODE = "fake-judge-code";
    process.env.DAILY_GLOBAL_CAP = "0";
    expect(decide(null, 0, 0)).toEqual({ allowed: false, reason: "global_cap" });
    expect(decide("fake-judge-code", 0, 0)).toEqual({ allowed: false, reason: "global_cap" });
  });
});

describe("decideLimits order", () => {
  it("the global cap is reported before the user limit", () => {
    expect(
      decideLimits({ tier: "friend", userAttemptsToday: 3, globalAttemptsToday: 200, globalCap: 200, recentRejections: 0 }),
    ).toEqual({ allowed: false, reason: "global_cap" });
  });
});

describe("post-insert re-check", () => {
  // Counts read after the attempt row is inserted, so they include it.
  it("friend: the 3rd row passes, a racing 4th is rolled back", () => {
    const after = { tier: "friend" as const, globalAttemptsToday: 10, globalCap: 200 };
    expect(exceedsLimitsAfterInsert({ ...after, userAttemptsToday: 3 })).toBe(false);
    expect(exceedsLimitsAfterInsert({ ...after, userAttemptsToday: 4 })).toBe(true);
  });

  it("the global cap: the 200th row passes, the 201st is rolled back, judges included", () => {
    for (const tier of ["friend", "judge"] as const) {
      const after = { tier, userAttemptsToday: 1, globalCap: 200 };
      expect(exceedsLimitsAfterInsert({ ...after, globalAttemptsToday: 200 })).toBe(false);
      expect(exceedsLimitsAfterInsert({ ...after, globalAttemptsToday: 201 })).toBe(true);
    }
  });

  it("two parallel friends with 2 used both pass decideLimits; the re-check catches the second", () => {
    const before = { tier: "friend" as const, userAttemptsToday: 2, globalAttemptsToday: 0, globalCap: 200, recentRejections: 0 };
    expect(decideLimits(before).allowed).toBe(true);
    expect(decideLimits(before).allowed).toBe(true);
    // Both rows are in when each request re-reads.
    expect(
      exceedsLimitsAfterInsert({ tier: "friend", userAttemptsToday: 4, globalAttemptsToday: 2, globalCap: 200 }),
    ).toBe(true);
  });

  it("remaining after a rollback reflects the counts without the removed row", () => {
    // The route subtracts its own row before computing what is left.
    expect(remainingFor({ tier: "friend", userAttemptsToday: 4 - 1, globalAttemptsToday: 5, globalCap: 200 })).toBe(0);
    expect(remainingFor({ tier: "judge", userAttemptsToday: 0, globalAttemptsToday: 201 - 1, globalCap: 200 })).toBe(0);
  });
});
