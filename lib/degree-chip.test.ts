import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { getDegreeChip, getDegreeChips, getDegrees } from "./static-data";
import { THEMES } from "./themes";
import degreesMeta from "../data/degrees-meta.json";

// Phase 8, requirement 1: degree identity chips.

const root = process.cwd();
const globals = readFileSync(join(root, "app", "globals.css"), "utf8");
const themesCss = readFileSync(join(root, "styles", "themes.css"), "utf8");
const chipCss = readFileSync(join(root, "app", "components", "DegreeChip.module.css"), "utf8");
const BADGE_INK = /--badge-ink:\s*(#[0-9a-fA-F]{6})/.exec(globals)?.[1] ?? "";

describe("degree chip contrast (req 1.3)", () => {
  it("chip text uses the fixed dark ink, which no theme overrides", () => {
    expect(chipCss).toMatch(/\.chip\s*\{[^}]*color:\s*var\(--badge-ink\)/);
    expect(BADGE_INK).toBe("#000000");
    expect(themesCss).not.toMatch(/--badge-ink/);
    expect(THEMES.length).toBeGreaterThan(0);
  });

  it.each(Object.entries(degreesMeta))("%s: dark ink on its colour is ≥ 4.5:1", (_id, meta) => {
    expect(contrastRatio(BADGE_INK, meta.color)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("getDegreeChip (req 1.1, 1.2)", () => {
  it("gives icon, code, colour and the name in the active language", () => {
    expect(getDegreeChip("computer-engineering")).toEqual({
      id: "computer-engineering",
      name: "Computer Engineering",
      icon: "💻",
      code: "CE",
      color: "#38BDF8",
    });
    expect(getDegreeChip("computer-engineering", "es")?.name).toBe("Ingeniería Informática");
  });

  it("returns null for unknown ids", () => {
    expect(getDegreeChip("no-such-degree")).toBeNull();
    expect(getDegreeChip("toString")).toBeNull();
  });

  it("every degree has a chip", () => {
    for (const d of getDegrees()) expect(getDegreeChip(d.id), d.id).not.toBeNull();
  });

  it("getDegreeChips keeps order, drops unknown ids and duplicates", () => {
    const chips = getDegreeChips(["law", "nope", "computer-engineering", "law", "toString"]);
    expect(chips.map((c) => c.id)).toEqual(["law", "computer-engineering"]);
    expect(getDegreeChips([])).toEqual([]);
  });
});
