import { describe, expect, it } from "vitest";
import associations from "../data/associations.json";
import {
  ACCESSORIES_BY_CATEGORY,
  BODIES,
  EYES,
  HEADS,
  MOUTHS,
  accessoryById,
} from "./creature-parts";
import {
  DEFAULT_BODY_COLOR,
  buildCreature,
  creatureLabel,
  fnv1a,
  type CreatureAssociation,
} from "./creature";
import { createT } from "./i18n/translate";

// Requirement 8.1 to 8.3: parts picked deterministically from the creature id,
// accessories from each association's category, colours from its `color`.

const ASSOCS: CreatureAssociation[] = associations.map((a) => ({
  id: a.id,
  category: a.category,
  color: a.color,
}));
const ids = Array.from({ length: 60 }, (_, i) => `creature-${i}-${i * 7919}`);

function triples<T>(list: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++)
      for (let k = j + 1; k < list.length; k++) out.push([list[i], list[j], list[k]]);
  return out;
}

describe("creature", () => {
  it("fnv1a matches known vectors", () => {
    expect(fnv1a("")).toBe(0x811c9dc5);
    expect(fnv1a("a")).toBe(0xe40c292c);
    expect(fnv1a("foobar")).toBe(0xbf9cf968);
  });

  it("has at least 4 bodies, heads, eyes and mouths, and 1 or 2 accessories per category", () => {
    for (const list of [BODIES, HEADS, EYES, MOUTHS]) {
      expect(list.length).toBeGreaterThanOrEqual(4);
      expect(new Set(list.map((p) => p.id)).size).toBe(list.length);
    }
    for (const a of ASSOCS) {
      const options = ACCESSORIES_BY_CATEGORY[a.category];
      expect(options, a.category).toBeDefined();
      expect(options.length).toBeGreaterThanOrEqual(1);
      expect(options.length).toBeLessThanOrEqual(2);
    }
  });

  it("same id and associations give the same creature", () => {
    const sets = [ASSOCS.slice(0, 2), ASSOCS.slice(3, 6), [ASSOCS[12], ASSOCS[0], ASSOCS[7]]];
    for (const id of ids) {
      for (const set of sets) {
        expect(buildCreature(id, set)).toEqual(buildCreature(id, [...set]));
      }
    }
  });

  it("the base parts depend only on the id", () => {
    for (const id of ids) {
      const a = buildCreature(id, ASSOCS.slice(0, 2));
      const b = buildCreature(id, ASSOCS.slice(5, 8));
      expect([a.body, a.head, a.eyes, a.mouth]).toEqual([b.body, b.head, b.eyes, b.mouth]);
    }
  });

  it("different ids generally give different creatures and use every part", () => {
    const models = ids.map((id) => buildCreature(id, ASSOCS.slice(0, 3)));
    const combos = new Set(models.map((m) => `${m.body}|${m.head}|${m.eyes}|${m.mouth}`));
    expect(combos.size).toBeGreaterThanOrEqual(ids.length * 0.75);
    expect(new Set(models.map((m) => m.body)).size).toBe(BODIES.length);
    expect(new Set(models.map((m) => m.head)).size).toBe(HEADS.length);
    expect(new Set(models.map((m) => m.eyes)).size).toBe(EYES.length);
    expect(new Set(models.map((m) => m.mouth)).size).toBe(MOUTHS.length);
  });

  it("a single association adds an accessory from its own category in its colour", () => {
    for (const assoc of ASSOCS) {
      const options = ACCESSORIES_BY_CATEGORY[assoc.category].map((o) => o.id);
      const seen = new Set<string>();
      for (const id of ids.slice(0, 20)) {
        const m = buildCreature(id, [assoc]);
        expect(m.accessories).toHaveLength(1);
        const [acc] = m.accessories;
        expect(options).toContain(acc.id);
        expect(acc).toMatchObject({ associationId: assoc.id, category: assoc.category, color: assoc.color });
        expect(m.bodyColor).toBe(assoc.color);
        expect(m.headColor).toBe(assoc.color);
        seen.add(acc.id);
      }
      // The id decides which option a category shows.
      expect(seen.size).toBe(options.length);
    }
  });

  it("every 3-association creature gets one category accessory per association, no slot clashes", () => {
    for (const set of triples(ASSOCS)) {
      for (const order of [set, [...set].reverse()]) {
        for (const id of ids.slice(0, 4)) {
          const m = buildCreature(id, order);
          expect(m.bodyColor).toBe(order[0].color);
          expect(m.headColor).toBe(order[1].color);
          expect(m.accessories.map((a) => a.associationId)).toEqual(order.map((a) => a.id));
          for (const [i, acc] of m.accessories.entries()) {
            expect(acc.slot).not.toBe("patch");
            expect(ACCESSORIES_BY_CATEGORY[order[i].category].map((o) => o.id)).toContain(acc.id);
            expect(accessoryById(acc.id)?.slot).toBe(acc.slot);
            expect(acc.color).toBe(order[i].color);
          }
          const single = m.accessories.filter((a) => a.slot !== "hand").map((a) => a.slot);
          expect(new Set(single).size).toBe(single.length);
          const hands = m.accessories.filter((a) => a.slot === "hand").map((a) => a.side);
          expect(hands).toEqual(["right", "left"].slice(0, hands.length));
        }
      }
    }
  });

  it("an unknown category falls back to a patch in the association colour", () => {
    const m = buildCreature("x", [{ id: "mystery", category: "unknown", color: "#123456" }]);
    expect(m.accessories).toEqual([
      { id: "patch", slot: "patch", patchIndex: 0, associationId: "mystery", category: "unknown", color: "#123456" },
    ]);
  });

  it("no associations gives default colours and no accessories", () => {
    const m = buildCreature("x", []);
    expect(m.accessories).toEqual([]);
    expect(m.bodyColor).toBe(DEFAULT_BODY_COLOR);
  });

  it("builds the accessible label from the creature name", () => {
    const t = createT("en");
    expect(creatureLabel("Open Data Séance", t)).toBe("Creature drawing of Open Data Séance");
    expect(creatureLabel("  ", t)).toBe("Creature drawing");
    expect(creatureLabel("Open Data Séance", createT("es"))).toBe(
      "Dibujo de la criatura Open Data Séance",
    );
  });
});
