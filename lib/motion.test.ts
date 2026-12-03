import { describe, expect, it } from "vitest";
import { shouldBounce, startsAliveFlash } from "./motion";
import type { CreatureStatus } from "./types";

// Requirement 7.4: motion only at key moments, started by the event.

describe("shouldBounce", () => {
  it("bounces only after a confirmed new vote", () => {
    expect(shouldBounce(false, { ok: true })).toBe(true);
  });

  it("does not bounce when a vote is removed or the write failed", () => {
    expect(shouldBounce(true, { ok: true })).toBe(false);
    expect(shouldBounce(false, { ok: false })).toBe(false);
    expect(shouldBounce(true, { ok: false })).toBe(false);
  });
});

describe("startsAliveFlash", () => {
  const notAlive: CreatureStatus[] = ["proposed", "voted", "stitching"];

  it("flashes on mount only when asked and the creature is alive", () => {
    expect(startsAliveFlash(null, "alive", true)).toBe(true);
    expect(startsAliveFlash(null, "alive", false)).toBe(false);
    for (const s of notAlive) expect(startsAliveFlash(null, s, true)).toBe(false);
  });

  it("flashes when the status turns alive, whatever the mount option", () => {
    for (const s of notAlive) {
      expect(startsAliveFlash(s, "alive", false)).toBe(true);
      expect(startsAliveFlash(s, "alive", true)).toBe(true);
    }
  });

  it("never flashes again while it stays alive, nor for other changes", () => {
    expect(startsAliveFlash("alive", "alive", true)).toBe(false);
    expect(startsAliveFlash("proposed", "voted", true)).toBe(false);
    expect(startsAliveFlash("voted", "stitching", true)).toBe(false);
  });
});
