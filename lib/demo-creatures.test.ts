import { describe, expect, it } from "vitest";
import associations from "../data/associations.json";
import { DEMO_CREATURES, pickDemoCreature } from "./demo-creatures";

// Requirement 6.6: pre-generated demo creatures, fictional names only.

const FORMATS = ["workshop", "hackathon", "mock-trial", "talk"];
const ASSOCIATION_IDS = new Set(associations.map((a) => a.id));

describe("demo creatures", () => {
  it("has several creatures with unique ids", () => {
    expect(DEMO_CREATURES.length).toBeGreaterThanOrEqual(2);
    const ids = DEMO_CREATURES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses valid formats, non-empty text and only associations from data/associations.json", () => {
    for (const c of DEMO_CREATURES) {
      expect(FORMATS).toContain(c.format);
      expect(c.title.trim()).not.toBe("");
      expect(c.summary.trim()).not.toBe("");
      expect(c.topic.trim()).not.toBe("");
      expect(c.associationIds.length).toBeGreaterThanOrEqual(2);
      for (const id of c.associationIds) expect(ASSOCIATION_IDS.has(id)).toBe(true);
    }
  });

  it("never picks the same creature twice in a row", () => {
    let previous = pickDemoCreature();
    for (let i = 0; i < 50; i++) {
      const next = pickDemoCreature(previous.id);
      expect(next.id).not.toBe(previous.id);
      previous = next;
    }
  });
});
