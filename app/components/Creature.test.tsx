import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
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
      <Creature {...props} associationIds={[...props.associationIds, "innovamp-ai"]} />,
    );
    const pair = renderToStaticMarkup(<Creature {...props} />);
    expect(legacy.replace(/id="[^"]*"|url\(#[^)]*\)/g, "")).toBe(
      pair.replace(/id="[^"]*"|url\(#[^)]*\)/g, ""),
    );
    expect(legacy).not.toContain(byId.get("innovamp-ai")!.color);
  });

  it("renders an SVG image labelled with the creature name", () => {
    const html = renderToStaticMarkup(<Creature {...props} size={96} />);
    expect(html).toMatch(/<svg[^>]*role="img"/);
    expect(html).toContain('aria-label="Creature drawing of AI on Trial"');
    expect(html).toContain('width="96"');
    expect(html).not.toContain("crispEdges");
  });

  it("is deterministic for the same props", () => {
    const a = renderToStaticMarkup(<Creature {...props} />);
    const b = renderToStaticMarkup(<Creature {...props} />);
    // useId differs between separate renders; compare without the clip id.
    const strip = (s: string) => s.replace(/creature-body-[\w-]+/g, "ID");
    expect(strip(a)).toBe(strip(b));
  });

  it("paints with the association colours", () => {
    const html = renderToStaticMarkup(<Creature {...props} />);
    for (const id of props.associationIds) {
      expect(html).toContain(`fill="${byId.get(id)!.color}"`);
    }
  });

  it("draws a pair with both association colours and still renders legacy counts", () => {
    const pair = ["ad-monstra", "ghoul"];
    const html = renderToStaticMarkup(<Creature id="pair-1" name="Pair" associationIds={pair} />);
    for (const id of pair) expect(html).toContain(`fill="${byId.get(id)!.color}"`);
    for (const ids of [["ghoul"], ["ad-monstra", "ghoul", "i2crypt", "isa"]]) {
      const legacy = renderToStaticMarkup(<Creature id="legacy-1" name="Old" associationIds={ids} />);
      expect(legacy).toContain('aria-label="Creature drawing of Old"');
    }
  });

  it("ignores unknown association ids and still draws a creature", () => {
    const html = renderToStaticMarkup(
      <Creature id="x" name="Lonely" associationIds={["not-a-real-id"]} />,
    );
    expect(html).toContain('aria-label="Creature drawing of Lonely"');
    expect(html).toContain("<path");
  });
});
