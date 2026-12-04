import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { THEMES } from "./themes";
import associations from "../data/associations.json";

// Requirement 6.6, 6.7: creature SVGs, badges, stitching animation, tour,
// credits widget and banners take outlines, backgrounds and text from theme
// variables. Association colours (data/associations.json) are the only data
// colours; they keep an outline and black or white badge text at 4.5:1.

const root = process.cwd();
const dir = join(root, "app", "components");
// ThemePicker swatches are the one place that must show raw theme colours.
const EXEMPT = new Set(["ThemePicker.tsx", "ThemePicker.module.css"]);
const files = readdirSync(dir).filter(
  (f) => /\.(css|tsx)$/.test(f) && !/\.test\./.test(f) && !EXEMPT.has(f),
);
const colorLiteral = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|:\s*(white|black)\b/;

const css = readFileSync(join(root, "app", "globals.css"), "utf8");
const themes = readFileSync(join(root, "styles", "themes.css"), "utf8");
const hexOf = (src: string, name: string) =>
  new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(src)?.[1] ?? "";
function themeTokens(id: string): Record<string, string> {
  const m = themes.match(new RegExp(`\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`));
  const out: Record<string, string> = {};
  for (const d of (m?.[1] ?? "").matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) out[d[1]] = d[2];
  return out;
}

describe("no hard-coded colours in themed components (Req 6.6, 6.7)", () => {
  it.each(files)("%s uses theme variables only", (f) => {
    const src = readFileSync(join(dir, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(src.match(colorLiteral)?.[0]).toBeUndefined();
  });
  it("creature defaults are CSS variables", () => {
    const src = readFileSync(join(root, "lib", "creature.ts"), "utf8");
    expect(src).toMatch(/DEFAULT_BODY_COLOR = "var\(--/);
    expect(src).toMatch(/DEFAULT_HEAD_COLOR = "var\(--/);
  });
});

describe("association badges on every theme", () => {
  const badgeInk = hexOf(css, "badge-ink");
  const badgePaper = hexOf(css, "badge-paper");
  it("badge text colours are black and white", () => {
    expect(badgeInk).toBe("#000000");
    expect(badgePaper).toBe("#ffffff");
  });
  it("badge text reaches 4.5:1 on every association colour", () => {
    for (const a of associations) {
      const best = Math.max(contrastRatio(a.color, badgeInk), contrastRatio(a.color, badgePaper));
      expect(best, a.id).toBeGreaterThanOrEqual(4.5);
    }
  });
  it.each(THEMES)("theme $id: badge edge ring (--text) separates from every background", (theme) => {
    const t = themeTokens(theme.id);
    for (const bg of ["bg", "surface", "surface-2"]) {
      expect(contrastRatio(t.text, t[bg]), `--text on --${bg}`).toBeGreaterThanOrEqual(3);
    }
  });
  it.each(THEMES)("theme $id: every association colour contrasts 3:1 with the ink or text outline", (theme) => {
    const t = themeTokens(theme.id);
    for (const a of associations) {
      const best = Math.max(contrastRatio(a.color, t.ink), contrastRatio(a.color, t.text));
      expect(best, a.id).toBeGreaterThanOrEqual(3);
    }
  });
  it.each(THEMES)("theme $id: creature moon backdrop reads against the ink outline", (theme) => {
    const t = themeTokens(theme.id);
    expect(contrastRatio(t.moon, t.ink)).toBeGreaterThanOrEqual(3);
  });
});
