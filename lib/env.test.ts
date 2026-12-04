import { describe, expect, it } from "vitest";
import { parseNonNegativeInt, parsePositiveInt } from "./env";

describe("parsePositiveInt", () => {
  it("returns whole numbers of 1 or more", () => {
    expect(parsePositiveInt("1", 10)).toBe(1);
    expect(parsePositiveInt("25", 10)).toBe(25);
    expect(parsePositiveInt("007", 10)).toBe(7);
  });

  it("trims surrounding whitespace", () => {
    expect(parsePositiveInt("  12 ", 10)).toBe(12);
    expect(parsePositiveInt("\t3\n", 10)).toBe(3);
  });

  it.each([
    ["missing", undefined],
    ["null", null],
    ["empty", ""],
    ["whitespace only", "   "],
    ["non-numeric", "ten"],
    ["trailing text", "10abc"],
    ["zero", "0"],
    ["negative", "-4"],
    ["a decimal", "2.5"],
    ["a decimal that looks whole", "3.0"],
    ["an exponent", "1e2"],
    ["a plus sign", "+3"],
    ["hex", "0x1A"],
    ["inner whitespace", "1 0"],
    ["beyond the safe integer range", "9007199254740993"],
  ])("falls back for %s", (_label, raw) => {
    expect(parsePositiveInt(raw, 10)).toBe(10);
  });
});

describe("parseNonNegativeInt", () => {
  it("accepts 0 and positive whole numbers", () => {
    expect(parseNonNegativeInt("0", 200)).toBe(0);
    expect(parseNonNegativeInt(" 150 ", 200)).toBe(150);
  });

  it.each([undefined, "", "abc", "-1", "1.5", "5x"])("falls back for %s", (raw) => {
    expect(parseNonNegativeInt(raw, 200)).toBe(200);
  });
});
