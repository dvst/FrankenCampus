import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
// Relative imports: Vitest has no path aliases configured.
import associations from "../../data/associations.json";
import { contrastRatio } from "../../lib/contrast";
import { WINKS, stitchingLabel } from "../../lib/copy";
import StitchingAnimation from "./StitchingAnimation";

// Requirement 8.4, 8.6 (and 2.3 for the badges): while the lab generates, the
// selected association badges are shown being stitched together; the static
// markup is the final composition, motion only behind no-preference.

const byId = new Map(associations.map((a) => [a.id, a]));
const render = (ids: string[]) =>
  renderToStaticMarkup(<StitchingAnimation associationIds={ids} />);
const esc = (s: string) => s.replace(/'/g, "&#x27;");
const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("StitchingAnimation", () => {
  it("renders nothing when no association is selected", () => {
    expect(render([])).toBe("");
    expect(render(["not-an-association"])).toBe("");
  });

  it("renders one badge with initials and colour, and no stitch, for one association", () => {
    const a = byId.get("ghoul")!;
    const html = render([a.id]);
    expect(count(html, "data-association=")).toBe(1);
    expect(html).toContain(`>${a.initials}</span>`);
    expect(html).toContain(`background:${a.color}`);
    expect(count(html, 'data-stitch=""')).toBe(0);
  });

  it("renders one badge per selected association, in order, joined by stitches", () => {
    const ids = ["ad-monstra", "iuris-mortis", "innovamp-ai"];
    const html = render(ids);
    expect(count(html, "data-association=")).toBe(3);
    expect(count(html, 'data-stitch=""')).toBe(2);
    const positions = ids.map((id) => html.indexOf(`data-association="${id}"`));
    expect(positions).toEqual([...positions].sort((x, y) => x - y));
    for (const id of ids) {
      const a = byId.get(id)!;
      expect(html).toContain(`>${a.initials}</span>`);
      expect(html).toContain(`background:${a.color}`);
    }
  });

  it("is a labelled image naming the associations; badges are decorative", () => {
    const ids = ["ad-monstra", "dead-bate"];
    const html = render(ids);
    const label = stitchingLabel(ids.map((id) => byId.get(id)!.name));
    expect(html).toMatch(/^<div[^>]*role="img"/);
    expect(html).toContain(`aria-label="${esc(label)}"`);
    expect(label).toBe(`${WINKS.stitching} Ad Monstra and Dead-Bate Club are being stitched together`);
    expect(html).toContain('aria-hidden="true"');
  });

  it("starts the outer badges outward, symmetric around the centre", () => {
    const html = render(["ad-monstra", "ghoul", "i2crypt"]);
    const offsets = [...html.matchAll(/--stitch-from:([-\d.]+)rem/g)].map((m) => Number(m[1]));
    expect(offsets).toEqual([-1.75, 0, 1.75]);
  });

  it("uses badge text with at least 4.5:1 contrast on every association colour", () => {
    for (const a of associations) {
      const html = render([a.id]);
      const text = /color:(#[0-9a-f]{3,6})/i.exec(html.replace(/background:[^;"]+;?/, ""));
      expect(text, a.id).not.toBeNull();
      const full = text![1].length === 4
        ? `#${[...text![1].slice(1)].map((c) => c + c).join("")}`
        : text![1];
      expect(contrastRatio(full, a.color), a.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps every animation inside prefers-reduced-motion: no-preference", () => {
    const css = readFileSync(join(__dirname, "StitchingAnimation.module.css"), "utf8");
    const media = css.indexOf("@media (prefers-reduced-motion: no-preference)");
    expect(media).toBeGreaterThan(-1);
    const animations = [...css.matchAll(/^\s*animation\s*:/gm)].map((m) => m.index!);
    expect(animations.length).toBeGreaterThan(0);
    for (const at of animations) expect(at).toBeGreaterThan(media);
  });
});

describe("stitchingLabel", () => {
  it("covers zero, one and many names", () => {
    expect(stitchingLabel([])).toBe(WINKS.stitching);
    expect(stitchingLabel(["GHOUL"])).toBe(`${WINKS.stitching} GHOUL is joining the creature`);
    expect(stitchingLabel(["A", "B", "C"])).toBe(
      `${WINKS.stitching} A, B and C are being stitched together`,
    );
  });
});
