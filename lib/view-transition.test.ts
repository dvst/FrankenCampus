import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { creatureTransitionName } from "./view-transition";

// Requirement 7.3, 7.5: shared names are unique per creature, and the
// reduced-motion rule silences every view transition pseudo-element.
describe("creatureTransitionName", () => {
  it("is deterministic so card and detail share the name", () => {
    expect(creatureTransitionName("abc")).toBe(creatureTransitionName("abc"));
  });

  it("is unique for distinct ids", () => {
    const ids = ["a", "b", "c", "a-1", "a1"];
    const names = ids.map(creatureTransitionName);
    expect(new Set(names).size).toBe(ids.length);
  });
});

describe("reduced motion", () => {
  it("disables group, old and new animations (covers the shared morph)", () => {
    const css = readFileSync("app/globals.css", "utf8");
    const block = css.slice(css.indexOf("prefers-reduced-motion: reduce"));
    expect(block).toContain("::view-transition-group(*)");
    expect(block).toMatch(/animation:\s*none\s*!important/);
  });
});
