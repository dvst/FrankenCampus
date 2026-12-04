import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_GLOBAL_CAP,
  DEFAULT_JUDGE_DAILY_LIMIT,
  DEFAULT_STUDENT_DAILY_LIMIT,
  decideLimits,
  dailyLimitFor,
  exceedsLimitsAfterInsert,
  isJudgeCode,
  nextMadridMidnight,
  parseGlobalCap,
  readLabLimits,
  remainingFor,
  resetLabel,
} from "./limits";

// The limits read process.env. Every test starts with the limit variables
// unset (so the defaults apply) and the original values are restored after.
// The codes are fake test values.
const KEYS = [
  "JUDGE_ACCESS_CODE",
  "DAILY_GLOBAL_CAP",
  "LAB_DAILY_LIMIT",
  "LAB_JUDGE_DAILY_LIMIT",
] as const;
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

const base = { globalAttemptsToday: 0, globalCap: 100, recentRejections: 0 };

describe("decideLimits", () => {
  it("students stop at 10 by default", () => {
    expect(decideLimits({ ...base, tier: "friend", userAttemptsToday: 9 }).allowed).toBe(true);
    expect(decideLimits({ ...base, tier: "friend", userAttemptsToday: 10 })).toEqual({
      allowed: false,
      reason: "user_limit",
    });
  });

  it("judges continue past 10 and stop at 30", () => {
    expect(decideLimits({ ...base, tier: "judge", userAttemptsToday: 10 }).allowed).toBe(true);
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

  it("the global cap is reported before the user limit", () => {
    expect(
      decideLimits({ tier: "friend", userAttemptsToday: 10, globalAttemptsToday: 200, globalCap: 200, recentRejections: 0 }),
    ).toEqual({ allowed: false, reason: "global_cap" });
  });
});

describe("remainingFor", () => {
  it("reports the tier limit minus attempts, bounded by the global cap", () => {
    expect(remainingFor({ ...base, tier: "friend", userAttemptsToday: 1 })).toBe(9);
    expect(remainingFor({ ...base, tier: "judge", userAttemptsToday: 1 })).toBe(29);
    expect(
      remainingFor({ tier: "judge", userAttemptsToday: 0, globalAttemptsToday: 98, globalCap: 100 }),
    ).toBe(2);
    expect(
      remainingFor({ tier: "friend", userAttemptsToday: 0, globalAttemptsToday: 100, globalCap: 100 }),
    ).toBe(0);
  });

  it("follows LAB_DAILY_LIMIT", () => {
    process.env.LAB_DAILY_LIMIT = "2";
    expect(remainingFor({ ...base, tier: "friend", userAttemptsToday: 0 })).toBe(2);
    expect(remainingFor({ ...base, tier: "friend", userAttemptsToday: 2 })).toBe(0);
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
    expect(parseGlobalCap("1.5")).toBe(200);
  });
});

// Phase 8, requirement 10: the three limits come from the environment, and
// missing or invalid values fall back to the defaults.
describe("readLabLimits", () => {
  it("defaults are 10 per student, 30 per judge, 200 for the campus", () => {
    expect(DEFAULT_STUDENT_DAILY_LIMIT).toBe(10);
    expect(DEFAULT_JUDGE_DAILY_LIMIT).toBe(30);
    expect(DEFAULT_GLOBAL_CAP).toBe(200);
    expect(readLabLimits()).toEqual({ studentDailyLimit: 10, judgeDailyLimit: 30, globalCap: 200 });
    expect(dailyLimitFor("friend")).toBe(10);
    expect(dailyLimitFor("judge")).toBe(30);
  });

  it("uses valid configured values", () => {
    process.env.LAB_DAILY_LIMIT = "2";
    process.env.LAB_JUDGE_DAILY_LIMIT = "50";
    process.env.DAILY_GLOBAL_CAP = "500";
    expect(readLabLimits()).toEqual({ studentDailyLimit: 2, judgeDailyLimit: 50, globalCap: 500 });
    expect(dailyLimitFor("friend")).toBe(2);
    expect(dailyLimitFor("judge")).toBe(50);
  });

  it("reads from an explicit source when given one", () => {
    expect(readLabLimits({ LAB_DAILY_LIMIT: "4" }).studentDailyLimit).toBe(4);
    expect(dailyLimitFor("judge", { LAB_JUDGE_DAILY_LIMIT: "7" })).toBe(7);
  });

  it.each([
    ["unset", undefined],
    ["empty", ""],
    ["blank", "   "],
    ["not a number", "abc"],
    ["trailing text", "10abc"],
    ["zero", "0"],
    ["negative", "-3"],
    ["a decimal", "2.5"],
    ["an exponent", "1e3"],
    ["a sign", "+5"],
    ["hex", "0x10"],
    ["too large", "99999999999999999999"],
  ])("per-user limits %s fall back to the defaults", (_label, raw) => {
    for (const key of ["LAB_DAILY_LIMIT", "LAB_JUDGE_DAILY_LIMIT"] as const) {
      if (raw === undefined) delete process.env[key];
      else process.env[key] = raw;
    }
    expect(dailyLimitFor("friend")).toBe(10);
    expect(dailyLimitFor("judge")).toBe(30);
  });

  it("trims surrounding whitespace", () => {
    process.env.LAB_DAILY_LIMIT = " 4\n";
    process.env.LAB_JUDGE_DAILY_LIMIT = "\t40 ";
    expect(dailyLimitFor("friend")).toBe(4);
    expect(dailyLimitFor("judge")).toBe(40);
  });

  it("LAB_DAILY_LIMIT=2: the third attempt is refused", () => {
    process.env.LAB_DAILY_LIMIT = "2";
    const input = { tier: "friend" as const, globalAttemptsToday: 0, globalCap: 200, recentRejections: 0 };
    expect(decideLimits({ ...input, userAttemptsToday: 1 })).toEqual({ allowed: true });
    expect(decideLimits({ ...input, userAttemptsToday: 2 })).toEqual({ allowed: false, reason: "user_limit" });
    expect(exceedsLimitsAfterInsert({ ...input, userAttemptsToday: 3 })).toBe(true);
  });

  it("the student limit does not change the judge limit", () => {
    process.env.LAB_DAILY_LIMIT = "1";
    expect(dailyLimitFor("judge")).toBe(30);
  });
});

describe("exceedsLimitsAfterInsert", () => {
  const after = { globalAttemptsToday: 1, globalCap: 200 };
  it("allows the row that reaches the limit exactly", () => {
    expect(exceedsLimitsAfterInsert({ ...after, tier: "friend", userAttemptsToday: 10 })).toBe(false);
    expect(exceedsLimitsAfterInsert({ ...after, tier: "judge", userAttemptsToday: 30 })).toBe(false);
  });
  it("flags a row that a parallel request pushed past a limit", () => {
    expect(exceedsLimitsAfterInsert({ ...after, tier: "friend", userAttemptsToday: 11 })).toBe(true);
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
// the limits from process.env and passes them to these functions; the helpers
// below do the same.
describe("limits with the server environment", () => {
  // Same steps as resolveTier and globalCap in app/api/lab/route.ts.
  const tierFor = (supplied: string | null) =>
    isJudgeCode(supplied, process.env.JUDGE_ACCESS_CODE) ? "judge" : "friend";
  const cap = () => readLabLimits().globalCap;
  const decide = (supplied: string | null, used: number, globalUsed = 0) =>
    decideLimits({
      tier: tierFor(supplied),
      userAttemptsToday: used,
      globalAttemptsToday: globalUsed,
      globalCap: cap(),
      recentRejections: 0,
    });

  it("a student is allowed with 9 used and blocked with 10 used", () => {
    expect(decide(null, 9)).toEqual({ allowed: true });
    expect(decide(null, 10)).toEqual({ allowed: false, reason: "user_limit" });
  });

  it("the right judge code gives 30: allowed with 29 used, blocked with 30", () => {
    process.env.JUDGE_ACCESS_CODE = "fake-judge-code";
    expect(tierFor("fake-judge-code")).toBe("judge");
    expect(decide("fake-judge-code", 29)).toEqual({ allowed: true });
    expect(decide("fake-judge-code", 30)).toEqual({ allowed: false, reason: "user_limit" });
  });

  it("LAB_JUDGE_DAILY_LIMIT changes the judge tier", () => {
    process.env.JUDGE_ACCESS_CODE = "fake-judge-code";
    process.env.LAB_JUDGE_DAILY_LIMIT = "40";
    expect(decide("fake-judge-code", 39)).toEqual({ allowed: true });
    expect(decide("fake-judge-code", 40)).toEqual({ allowed: false, reason: "user_limit" });
  });

  it("a wrong judge code falls back to the student tier", () => {
    process.env.JUDGE_ACCESS_CODE = "fake-judge-code";
    for (const wrong of ["fake-judge-cod", "FAKE-JUDGE-CODE", "fake-judge-code!", "x"]) {
      expect(tierFor(wrong)).toBe("friend");
    }
    expect(decide("wrong", 10)).toEqual({ allowed: false, reason: "user_limit" });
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

  it("the global cap defaults to 200 and stops students and judges at the boundary", () => {
    process.env.JUDGE_ACCESS_CODE = "fake-judge-code";
    expect(cap()).toBe(200);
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
    ["a decimal", "150.5", 200],
    ["trailing text", "120abc", 200],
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

describe("post-insert re-check", () => {
  // Counts read after the attempt row is inserted, so they include it.
  it("student: the 10th row passes, a racing 11th is rolled back", () => {
    const after = { tier: "friend" as const, globalAttemptsToday: 10, globalCap: 200 };
    expect(exceedsLimitsAfterInsert({ ...after, userAttemptsToday: 10 })).toBe(false);
    expect(exceedsLimitsAfterInsert({ ...after, userAttemptsToday: 11 })).toBe(true);
  });

  it("the global cap: the 200th row passes, the 201st is rolled back, judges included", () => {
    for (const tier of ["friend", "judge"] as const) {
      const after = { tier, userAttemptsToday: 1, globalCap: 200 };
      expect(exceedsLimitsAfterInsert({ ...after, globalAttemptsToday: 200 })).toBe(false);
      expect(exceedsLimitsAfterInsert({ ...after, globalAttemptsToday: 201 })).toBe(true);
    }
  });

  it("two parallel students with 9 used both pass decideLimits; the re-check catches the second", () => {
    const before = { tier: "friend" as const, userAttemptsToday: 9, globalAttemptsToday: 0, globalCap: 200, recentRejections: 0 };
    expect(decideLimits(before).allowed).toBe(true);
    expect(decideLimits(before).allowed).toBe(true);
    // Both rows are in when each request re-reads.
    expect(
      exceedsLimitsAfterInsert({ tier: "friend", userAttemptsToday: 11, globalAttemptsToday: 2, globalCap: 200 }),
    ).toBe(true);
  });

  it("remaining after a rollback reflects the counts without the removed row", () => {
    // The route subtracts its own row before computing what is left.
    expect(remainingFor({ tier: "friend", userAttemptsToday: 11 - 1, globalAttemptsToday: 5, globalCap: 200 })).toBe(0);
    expect(remainingFor({ tier: "judge", userAttemptsToday: 0, globalAttemptsToday: 201 - 1, globalCap: 200 })).toBe(0);
  });
});
