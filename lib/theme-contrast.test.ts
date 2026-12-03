import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio, parseHex, readCssColorTokens, relativeLuminance } from "./contrast";
import associations from "../data/associations.json";

// Requirement 7.1, 7.5: the comic palette lives in CSS variables in
// app/globals.css, and every text/background pair the UI uses is >= 4.5:1.
// The values are read from the stylesheet, so a palette change that breaks
// contrast fails here. The table of results is in docs/contrast.md.

const css = readFileSync(join(process.cwd(), "app", "globals.css"), "utf8");
const tokens = readCssColorTokens(css);
const v = (name: string) => {
  const hex = tokens[name];
  if (!hex) throw new Error(`missing colour token --${name}`);
  return hex;
};

// [text, background, where it is used]
const TEXT_PAIRS: [string, string, string][] = [
  ["fg", "bg", "body text, headings, top bar links"],
  ["fg", "surface", "cards, panels, banners, inputs, credits card"],
  ["fg", "surface-2", "tooltips, dismiss/close buttons"],
  ["fg", "info-bg", "celebration message, info banner"],
  ["fg", "success-bg", "success banner"],
  ["fg", "warn-bg", "warning banner"],
  ["muted", "bg", "meta lines, footer, breadcrumbs, upcoming stepper stage"],
  ["muted", "surface", "card meta, disabled actions, notification time"],
  ["muted", "surface-2", "proposed status pill"],
  ["acid", "bg", "active nav link, brand"],
  ["acid", "surface", "author role badge, next-step heading"],
  ["on-accent", "acid", "primary buttons, demo tag, stitch action"],
  ["on-accent", "orange", ".comic-button-orange, .comic-badge-orange"],
  ["on-accent", "purple", ".comic-button-purple, .comic-badge"],
  ["on-accent", "pink", ".comic-button-pink, .comic-badge-pink"],
  ["on-accent", "success", "stepper check mark"],
  ["orange", "bg", "orange accents on the page"],
  ["orange", "surface", "state message accents"],
  ["orange", "warn-bg", "stitching pill, warning banner title"],
  ["purple", "bg", "purple accents on the page"],
  ["purple", "surface", "purple accents on cards"],
  ["pink", "bg", "pink accents on the page"],
  ["pink", "surface", "pink accents on cards"],
  ["danger", "bg", "inline errors on the page"],
  ["danger", "surface", "error banner title, form errors on cards"],
  ["success", "bg", "done stepper stage, accepted state"],
  ["success", "surface", "accepted state on cards"],
  ["success", "success-bg", "alive pill, success banner title"],
  ["info", "bg", "current stepper label"],
  ["info", "surface", "info text on cards"],
  ["info", "info-bg", "voted pill, student role badge, voted button"],
  ["on-danger-solid", "danger-solid", "notification count badge"],
];

describe("contrast helpers", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
    expect(contrastRatio("#123456", "#123456")).toBe(1);
  });
  it("is symmetric and expands short hex", () => {
    expect(contrastRatio("#b6ff3b", "#07050d")).toBe(contrastRatio("#07050d", "#b6ff3b"));
    expect(parseHex("#fa0")).toEqual([255, 170, 0]);
    expect(relativeLuminance("#fff")).toBe(1);
    expect(() => parseHex("red")).toThrow();
  });
  it("resolves var() aliases and ignores non-colour tokens", () => {
    const t = readCssColorTokens(":root {\n  --a: #112233;\n  --b: var(--a);\n  --c: 3px solid var(--a);\n}");
    expect(t).toEqual({ a: "#112233", b: "#112233" });
  });
});

describe("comic theme tokens (Req 7.1)", () => {
  it("declares the palette, ink and background as CSS variables", () => {
    for (const name of ["ink", "bg", "acid", "orange", "purple", "pink"]) {
      expect(tokens[name], `--${name}`).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
  it("uses a dark background and dark ink", () => {
    expect(relativeLuminance(v("bg"))).toBeLessThan(0.05);
    expect(relativeLuminance(v("ink"))).toBeLessThan(0.01);
  });
  it("uses 2 to 3 px ink outlines and solid offset shadows with no blur", () => {
    expect(css).toMatch(/--outline-width:\s*3px;/);
    expect(css).toMatch(/--outline:\s*var\(--outline-width\) solid var\(--ink\);/);
    expect(css).toMatch(/--outline-thin:\s*2px solid var\(--ink\);/);
    // "x y 0 colour": the third length is the blur radius and must be 0.
    for (const m of css.matchAll(/--shadow[a-z-]*:\s*([^;]+);/g)) {
      expect(m[1], m[0]).toMatch(/^-?\d+px -?\d+px 0 var\(--[a-z]+\)$/);
    }
  });
  it("defines the comic utilities", () => {
    for (const cls of [".comic-card", ".comic-button", ".comic-badge"]) {
      expect(css).toContain(`${cls} {`);
    }
  });
});

describe("text contrast (Req 7.5)", () => {
  for (const [fg, bg, where] of TEXT_PAIRS) {
    it(`--${fg} on --${bg} (${where}) is at least 4.5:1`, () => {
      expect(contrastRatio(v(fg), v(bg))).toBeGreaterThanOrEqual(4.5);
    });
  }
  it("association badges get black or white text at 4.5:1 or more", () => {
    for (const a of associations) {
      const best = Math.max(contrastRatio(a.color, "#000000"), contrastRatio(a.color, "#ffffff"));
      expect(best, a.id).toBeGreaterThanOrEqual(4.5);
    }
  });
});
