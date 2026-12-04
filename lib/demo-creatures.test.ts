import { describe, expect, it } from "vitest";
import associations from "../data/associations.json";
import {
  buildDemoCreature,
  buildTwist,
  DEMO_CREATURES,
  hashString,
  normaliseText,
  pickDemoCreature,
  TWIST_TABLE,
  TWIST_TABLE_ES,
  type DemoCreature,
} from "./demo-creatures";
import { localizeAssociation } from "./i18n-data";
import { tooLiteral } from "./lab-schema";
import type { Association } from "./types";
import { validatePairCreatures } from "./validate-data";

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
      expect(c.associationIds).toHaveLength(2);
      for (const id of c.associationIds) expect(ASSOCIATION_IDS.has(id)).toBe(true);
    }
  });

  // Phase 7 (req 1.4, 2.6): pairs with topic, description and contributions.
  it("passes the strict pair validation", () => {
    expect(
      validatePairCreatures([...DEMO_CREATURES], associations as Association[]),
    ).toEqual([]);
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

describe("demo vault builder (req 3.6, 3.8)", () => {
  const byId = new Map((associations as Association[]).map((a) => [a.id, a]));
  const input = {
    idea: "A workshop about rockets and the news",
    degreeId: "computer-engineering",
    associationIds: ["ad-monstra", "ghost-press"],
  };

  it("uses the category-pair twist table and the generic fallback", () => {
    expect(buildTwist(byId.get("ad-monstra")!, byId.get("ghost-press")!)).toBe(
      TWIST_TABLE["aerospace+journalism"],
    );
    const twist = buildTwist(byId.get("ghoul")!, byId.get("fang-finance")!);
    expect(twist).toContain("GHOUL brings ");
    expect(twist).toContain("; Fang Finance turns it into ");
  });

  it("is deterministic and returns a valid pair with twist and contributions", () => {
    const x = buildDemoCreature(input, []);
    expect(buildDemoCreature(input, [])).toEqual(x);
    expect(hashString("a")).toBe(hashString("a"));
    expect(x.associationIds).toHaveLength(2);
    expect(x.contributions).toHaveLength(2);
    expect(x.twist?.length).toBeGreaterThan(0);
    expect(x.fromYourIdea?.length).toBeGreaterThan(0);
    expect(validatePairCreatures([x], associations as Association[])).toEqual([]);
    expect(x.title.length).toBeLessThanOrEqual(60);
  });

  it("does not copy the idea", () => {
    const idea = "Computer Engineering students explore Graph traversal seen through";
    const x = buildDemoCreature({ ...input, idea }, []);
    expect(tooLiteral(idea, `${x.title} ${x.summary}`)).toBe(false);
  });

  it("differs from other demo creatures of the same category pair", () => {
    const made: DemoCreature[] = [];
    for (let i = 0; i < 6; i++) {
      // Same idea, degree and pair: the hash picks the same variant every time.
      const next = buildDemoCreature(input, made);
      const sig = (c: DemoCreature) =>
        normaliseText(
          [c.title, c.summary, c.topic, ...c.contributions.map((x) => x.role)].join(" "),
        );
      for (const o of made) expect(sig(next)).not.toBe(sig(o));
      made.push({ ...next, id: `x${i}` });
    }
  });

  it("appends a degree topic to the title when every variant clashes", () => {
    const first = buildDemoCreature(input, []);
    // Block all variants by pre-filling creatures that equal each rotation.
    const blockers: DemoCreature[] = [];
    for (let i = 0; i < 4; i++) {
      const c = buildDemoCreature(input, blockers);
      blockers.push({ ...c, id: `b${i}` });
    }
    const last = buildDemoCreature(input, blockers);
    expect(blockers.map((b) => b.title)).toContain(first.title);
    expect(last.title).toMatch(/\(.+\)$/);
  });

  it("rejects a selection that is not two known associations", () => {
    expect(() => buildDemoCreature({ ...input, associationIds: ["ghoul"] })).toThrow();
    expect(() =>
      buildDemoCreature({ ...input, associationIds: ["ghoul", "nope"] }),
    ).toThrow();
  });
});

// Phase 8 (req 5.1, 9.8): the demo vault in Spanish.
describe("demo vault in Spanish", () => {
  const byId = new Map((associations as Association[]).map((a) => [a.id, a]));
  const input = {
    idea: "Un taller sobre cohetes y noticias",
    degreeId: "computer-engineering",
    associationIds: ["ad-monstra", "ghost-press"],
    locale: "es" as const,
  };

  it("builds a valid Spanish creature with the Spanish twist table", () => {
    const x = buildDemoCreature(input, []);
    expect(x.twist).toBe(TWIST_TABLE_ES["aerospace+journalism"]);
    expect(x.fromYourIdea).toMatch(/^Mantuvimos/);
    expect(validatePairCreatures([x], associations as Association[])).toEqual([]);
    // Same variant as English (the seed ignores the language), different text.
    const en = buildDemoCreature({ ...input, locale: "en" }, []);
    expect(x.id).toBe(en.id);
    expect(x.summary).not.toBe(en.summary);
  });

  it("uses the Spanish generic twist for pairs without a table entry", () => {
    const a = localizeAssociation(byId.get("ghoul")!, "es");
    const b = localizeAssociation(byId.get("fang-finance")!, "es");
    const twist = buildTwist(a, b, "es");
    expect(twist).toContain("GHOUL aporta ");
    expect(twist).toContain("; Fang Finance lo convierte en ");
  });

  it("picks pre-generated demo creatures in Spanish", () => {
    const en = new Set(DEMO_CREATURES.map((c) => c.title));
    for (let i = 0; i < 10; i++) expect(en.has(pickDemoCreature(undefined, "es").title)).toBe(false);
  });
});

