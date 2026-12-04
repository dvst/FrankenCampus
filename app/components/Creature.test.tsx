import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { tEn, withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
import associations from "../../data/associations.json";
import Creature from "./Creature";

// Requirement 8.1, 8.3, 8.5: inline composed SVG with role="img" and an
// aria-label built from the creature name; same props, same drawing.

const byId = new Map(associations.map((a) => [a.id, a]));

describe("Creature", () => {
  const props = {
    id: "demo-ai-on-trial",
    name: "AI on Trial",
    associationIds: ["iuris-mortis", "dead-bate"],
  };

  it("draws a legacy 3-association creature exactly like its first two (req 2.5)", () => {
    const legacy = renderToStaticMarkup(
      <Creature t={tEn} {...props} associationIds={[...props.associationIds, "innovamp-ai"]} />,
    );
    const pair = renderToStaticMarkup(<Creature t={tEn} {...props} />);
    expect(legacy.replace(/id="[^"]*"|url\(#[^)]*\)/g, "")).toBe(
      pair.replace(/id="[^"]*"|url\(#[^)]*\)/g, ""),
    );
    expect(legacy).not.toContain(byId.get("innovamp-ai")!.color);
  });

  it("renders an SVG image labelled with the creature name", () => {
    const html = renderToStaticMarkup(<Creature t={tEn} {...props} size={96} />);
    expect(html).toMatch(/<svg[^>]*role="img"/);
    expect(html).toContain('aria-label="Creature drawing of AI on Trial"');
    expect(html).toContain('width="96"');
    expect(html).not.toContain("crispEdges");
  });

  it("is deterministic for the same props", () => {
    const a = renderToStaticMarkup(<Creature t={tEn} {...props} />);
    const b = renderToStaticMarkup(<Creature t={tEn} {...props} />);
    // useId differs between separate renders; compare without the clip id.
    const strip = (s: string) => s.replace(/creature-body-[\w-]+/g, "ID");
    expect(strip(a)).toBe(strip(b));
  });

  it("paints with the association colours", () => {
    const html = renderToStaticMarkup(<Creature t={tEn} {...props} />);
    for (const id of props.associationIds) {
      expect(html).toContain(`fill="${byId.get(id)!.color}"`);
    }
  });

  it("draws a pair with both association colours and still renders legacy counts", () => {
    const pair = ["ad-monstra", "ghoul"];
    const html = renderToStaticMarkup(<Creature t={tEn} id="pair-1" name="Pair" associationIds={pair} />);
    for (const id of pair) expect(html).toContain(`fill="${byId.get(id)!.color}"`);
    for (const ids of [["ghoul"], ["ad-monstra", "ghoul", "i2crypt", "isa"]]) {
      const legacy = renderToStaticMarkup(<Creature t={tEn} id="legacy-1" name="Old" associationIds={ids} />);
      expect(legacy).toContain('aria-label="Creature drawing of Old"');
    }
  });

  // Phase 8, requirement 4: living creatures.
  describe("by status", () => {
    const draw = (status?: "proposed" | "voted" | "stitching" | "alive") =>
      renderToStaticMarkup(<Creature t={tEn} {...props} status={status} />);
    const tileTag = (html: string) => html.match(/<span[^>]*data-creature[^>]*>/)![0];

    it("puts the status class and the offset on the tile", () => {
      for (const status of ["proposed", "voted", "stitching", "alive"] as const) {
        expect(tileTag(draw(status))).toContain(`creature--${status}`);
      }
      expect(tileTag(draw())).not.toContain("creature--");
      expect(tileTag(draw("alive"))).toMatch(/style="--offset:\d\.\d{3}s"/);
      expect(tileTag(draw("alive"))).toBe(tileTag(draw("alive")));
      expect(tileTag(draw("proposed"))).not.toContain("--offset");
    });

    it("marks the parts the CSS moves", () => {
      const html = draw("alive");
      expect(html).toContain('class="body-group"');
      expect(html).toContain('class="eyes"');
      expect(html).toContain('class="accessory"');
    });

    it("draws the seam, needle and spark only while Stitching", () => {
      const stitching = draw("stitching");
      for (const part of ['class="seam"', 'class="needle"', 'class="spark"', "stitch stitch-5"]) {
        expect(stitching).toContain(part);
        for (const other of ["alive", "voted", "proposed"] as const) {
          expect(draw(other)).not.toContain(part);
        }
      }
    });

    it("keeps its accessible name while animated", () => {
      for (const status of ["stitching", "alive"] as const) {
        expect(draw(status)).toContain('aria-label="Creature drawing of AI on Trial"');
      }
    });
  });

  it("ignores unknown association ids and still draws a creature", () => {
    const html = renderToStaticMarkup(
      <Creature t={tEn} id="x" name="Lonely" associationIds={["not-a-real-id"]} />,
    );
    expect(html).toContain('aria-label="Creature drawing of Lonely"');
    expect(html).toContain("<path");
  });
});
