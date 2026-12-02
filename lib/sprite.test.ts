import { describe, expect, it } from "vitest";
import {
  GRID,
  PALETTE,
  buildGrid,
  buildSprite,
  cellColor,
  colorForAssociation,
  fnv1a,
  pickEmojis,
} from "./sprite";

const ids = Array.from({ length: 40 }, (_, i) => `creature-${i}-${i * 7919}`);

describe("sprite", () => {
  it("fnv1a matches known vectors", () => {
    expect(fnv1a("")).toBe(0x811c9dc5);
    expect(fnv1a("a")).toBe(0xe40c292c);
  });

  it("same id gives the same sprite", () => {
    for (const id of ids) {
      expect(buildSprite(id, ["a", "b"])).toEqual(buildSprite(id, ["a", "b"]));
    }
  });

  it("grid is 12x12 and mirror-symmetric", () => {
    for (const id of ids) {
      const g = buildGrid(id);
      expect(g).toHaveLength(GRID);
      for (const row of g) {
        expect(row).toHaveLength(GRID);
        expect(row).toEqual([...row].reverse());
      }
    }
  });

  it("different ids give different grids", () => {
    const keys = new Set(ids.map((id) => JSON.stringify(buildGrid(id))));
    expect(keys.size).toBeGreaterThan(ids.length / 2);
  });

  it("has two eyes and a body", () => {
    for (const id of ids) {
      const flat = buildGrid(id).flat();
      expect(flat.filter((c) => c === 3)).toHaveLength(2);
      expect(flat.filter((c) => c === 2).length).toBeGreaterThan(10);
    }
  });

  it("uses one or two emojis and association colours from the palette", () => {
    for (const id of ids) {
      const n = pickEmojis(id).length;
      expect(n === 1 || n === 2).toBe(true);
    }
    expect(PALETTE).toContain(colorForAssociation("assoc-1"));
    const s = buildSprite("x", ["a", "b", "c"]);
    expect(s.colors).toHaveLength(3);
    expect(buildSprite("x", []).colors).toHaveLength(1);
  });

  it("cellColor returns null for empty cells", () => {
    expect(cellColor(0, 0, ["#fff"])).toBeNull();
    expect(cellColor(2, 5, ["#111111", "#222222"])).not.toBeNull();
  });
});
