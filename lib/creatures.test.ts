import { describe, expect, it } from "vitest";
import { displayAssociations, isLegacy } from "./creatures";

// Phase 7 requirements 2.2 and 2.5: legacy creatures render as pairs.
describe("displayAssociations", () => {
  it("keeps the first two ids of a legacy creature, in order", () => {
    expect(displayAssociations({ associationIds: ["a", "b", "c"] })).toEqual(["a", "b"]);
    expect(displayAssociations(["a", "b", "c", "d"])).toEqual(["a", "b"]);
  });
  it("leaves a pair and shorter lists unchanged, without mutating", () => {
    const ids = ["a", "b"];
    expect(displayAssociations({ associationIds: ids })).toEqual(["a", "b"]);
    expect(displayAssociations(["a"])).toEqual(["a"]);
    expect(displayAssociations([])).toEqual([]);
    expect(ids).toEqual(["a", "b"]);
  });
});

// Phase 7 requirement 1.8: legacy means an association count other than 2.
describe("isLegacy", () => {
  it("is false only for exactly 2 associations", () => {
    expect(isLegacy({ associationIds: ["a", "b"] })).toBe(false);
    expect(isLegacy(2)).toBe(false);
  });
  it("is true for any other count", () => {
    expect(isLegacy({ associationIds: [] })).toBe(true);
    expect(isLegacy({ associationIds: ["a"] })).toBe(true);
    expect(isLegacy({ associationIds: ["a", "b", "c"] })).toBe(true);
    expect(isLegacy(0)).toBe(true);
    expect(isLegacy(4)).toBe(true);
  });
});
