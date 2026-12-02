import { describe, expect, it } from "vitest";
import {
  decideLimits,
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
  it("uses the value, or 100 when missing or invalid", () => {
    expect(parseGlobalCap("200")).toBe(200);
    expect(parseGlobalCap(undefined)).toBe(100);
    expect(parseGlobalCap("abc")).toBe(100);
    expect(parseGlobalCap("-5")).toBe(100);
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
