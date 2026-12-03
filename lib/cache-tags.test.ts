import { describe, expect, it } from "vitest";
import { CREATURES_CACHE_LIFE, CREATURES_TAG } from "./cache-tags";
import {
  MAX_ACTION_ID_LENGTH,
  isActionId,
  isStitchDecision,
} from "./action-input";

describe("creature cache settings", () => {
  it("revalidates every 30 seconds (requirement 1.5)", () => {
    expect(CREATURES_CACHE_LIFE.revalidate).toBe(30);
  });

  it("is a valid cacheLife profile", () => {
    // Next.js requires expire > revalidate and enforces a 30 s minimum stale.
    expect(CREATURES_CACHE_LIFE.expire).toBeGreaterThan(
      CREATURES_CACHE_LIFE.revalidate,
    );
    expect(CREATURES_CACHE_LIFE.stale).toBeGreaterThanOrEqual(30);
  });

  it("uses a short, non-empty tag", () => {
    expect(CREATURES_TAG).toBe("creatures");
    expect(CREATURES_TAG.length).toBeLessThanOrEqual(256);
  });
});

describe("Server Action input checks", () => {
  it("accepts slug ids", () => {
    expect(isActionId("night-library-3f9a1c2e")).toBe(true);
    expect(isActionId("a".repeat(MAX_ACTION_ID_LENGTH))).toBe(true);
  });

  it("rejects non-strings, empty, too long and control characters", () => {
    for (const bad of [undefined, null, 42, {}, ["id"], ""]) {
      expect(isActionId(bad)).toBe(false);
    }
    expect(isActionId("a".repeat(MAX_ACTION_ID_LENGTH + 1))).toBe(false);
    expect(isActionId("id\u0000x")).toBe(false);
    expect(isActionId("id\nx")).toBe(false);
  });

  it("accepts only the two stitch decisions", () => {
    expect(isStitchDecision("accepted")).toBe(true);
    expect(isStitchDecision("declined")).toBe(true);
    for (const bad of ["pending", "ACCEPTED", "", null, 1]) {
      expect(isStitchDecision(bad)).toBe(false);
    }
  });
});
