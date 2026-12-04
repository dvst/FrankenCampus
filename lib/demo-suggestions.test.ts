import { describe, expect, it } from "vitest";
import { buildDemoSuggestions, keywordScore, pickDemoPairs } from "./demo-suggestions";
import { SUGGESTION_COUNT, pairKey, validateSuggestions } from "./lab-suggestions";
import { getAssociations, getDegrees } from "./static-data";

// Phase 8, requirement 9.9: without the model, the demo vault still returns 3
// suggestions with 3 different valid pairs, the same ones for the same idea.

const MATCHABLE = getAssociations({ matchableOnly: true });
const ALLOWED = MATCHABLE.map((a) => a.id);
const byId = new Map(MATCHABLE.map((a) => [a.id, a]));

const IDEAS = [
  "rockets and drones for a wind tunnel test",
  "a mock trial about privacy and AI models",
  "how to pitch a startup to investors",
  "Linux workshops for first-year students",
  "debate about journalism and fake news",
  "intercambio cultural con estudiantes Erasmus",
  "x",
  "robótica y programación competitiva",
];

describe("pickDemoPairs", () => {
  it("returns 3 different pairs of 2 different matchable associations", () => {
    for (const idea of IDEAS) {
      const pairs = pickDemoPairs(idea);
      expect(pairs).toHaveLength(SUGGESTION_COUNT);
      expect(new Set(pairs.map(pairKey)).size).toBe(SUGGESTION_COUNT);
      for (const [a, b] of pairs) {
        expect(a).not.toBe(b);
        expect(ALLOWED).toContain(a);
        expect(ALLOWED).toContain(b);
      }
    }
  });

  it("is deterministic for the same idea", () => {
    for (const idea of IDEAS) expect(pickDemoPairs(idea)).toEqual(pickDemoPairs(idea));
  });

  it("prefers associations whose profile matches the idea", () => {
    const pairs = pickDemoPairs("rockets and drones for a wind tunnel test");
    // Ad Monstra's brings/activities mention rockets, drones and wind tunnels.
    expect(pairs[0]).toContain("ad-monstra");
    expect(keywordScore("rocket drone tunnel", byId.get("ad-monstra")!)).toBeGreaterThan(0);
  });
});

describe("buildDemoSuggestions", () => {
  it("builds 3 suggestions that pass the same checks as model output", () => {
    for (const degree of getDegrees()) {
      for (const idea of IDEAS) {
        const suggestions = buildDemoSuggestions({ idea, degreeId: degree.id });
        const result = validateSuggestions(
          { rejected: false, reason: null, suggestions },
          { allowedIds: ALLOWED, idea },
        );
        expect(result.ok, `${degree.id} / ${idea}: ${!result.ok && result.reason}`).toBe(true);
      }
    }
  });

  it("is deterministic for the same idea and degree", () => {
    const input = { idea: "how to pitch a startup to investors", degreeId: getDegrees()[0].id };
    expect(buildDemoSuggestions(input)).toEqual(buildDemoSuggestions(input));
  });
});
