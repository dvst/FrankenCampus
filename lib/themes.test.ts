import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio, relativeLuminance } from "./contrast";
import { DEFAULT_THEME, THEMES, getTheme, isThemeId } from "./themes";

// Requirement 6.1, 6.2: nine themes as CSS variables under [data-theme="…"],
// every text pair at least 4.5:1, comic outline and shadow kept.
const css = readFileSync(join(process.cwd(), "styles", "themes.css"), "utf8");

function themeTokens(id: string): Record<string, string> {
  const m = css.match(new RegExp(`\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`));
  if (!m) throw new Error(`no [data-theme="${id}"] block`);
  const out: Record<string, string> = {};
  for (const d of m[1].matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out[d[1]] = d[2].trim();
  return out;
}

const PAIRS: [string, string][] = [
  ["text", "bg"], ["text", "surface"], ["text", "surface-2"], ["text", "info-bg"],
  ["text", "success-bg"], ["text", "warn-bg"],
  ["muted", "bg"], ["muted", "surface"], ["muted", "surface-2"],
  ["primary", "bg"], ["primary", "surface"],
  ["on-accent", "primary"], ["on-accent", "orange"], ["on-accent", "purple"], ["on-accent", "pink"],
  ["orange", "bg"], ["orange", "surface"], ["orange", "warn-bg"],
  ["purple", "bg"], ["purple", "surface"], ["pink", "bg"], ["pink", "surface"],
  ["danger", "bg"], ["danger", "surface"], ["success", "bg"], ["success", "surface"],
  ["success", "success-bg"], ["info", "bg"], ["info", "surface"], ["info", "info-bg"],
];

describe("theme list", () => {
  it("has the nine themes with unique ids and Lab Night as default", () => {
    expect(THEMES.map((t) => t.id)).toEqual([
      "ghost-mist", "lab-night", "pumpkin", "dracula", "slime",
      "blood-moon", "candy-corn", "midnight-bat", "mummy",
    ]);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(9);
    expect(DEFAULT_THEME).toBe("lab-night");
    expect(getTheme("lab-night").isDark).toBe(true);
    expect(getTheme("nope").id).toBe("lab-night");
    expect(isThemeId("mummy")).toBe(true);
    expect(isThemeId("nope")).toBe(false);
  });
  it("marks the light themes", () => {
    expect(THEMES.filter((t) => !t.isDark).map((t) => t.id)).toEqual(["ghost-mist", "candy-corn", "mummy"]);
  });
});

describe.each(THEMES)("theme $id", (theme) => {
  const t = themeTokens(theme.id);
  it("declares the required variables", () => {
    for (const n of ["bg", "surface", "ink", "text", "muted", "primary", "danger", "shadow-color"]) {
      expect(t[n], `--${n}`).toBeTruthy();
    }
  });
  it("matches the swatch and isDark in lib/themes.ts", () => {
    expect(theme.swatch[0]).toBe(t.bg);
    expect(theme.swatch[1]).toBe(t.primary);
    expect(theme.swatch[2]).toBe(t.orange);
    expect(relativeLuminance(t.bg) < 0.2).toBe(theme.isDark);
  });
  it("keeps every text pair at 4.5:1 or more", () => {
    for (const [fg, bg] of PAIRS) {
      expect(contrastRatio(t[fg], t[bg]), `--${fg} on --${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("does not remove the comic outline or offset shadow", () => {
    expect(css).not.toMatch(/--(outline|shadow)(?!-color)[a-z-]*:/);
  });
});
