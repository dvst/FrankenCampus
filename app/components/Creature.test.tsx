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
    associationIds: ["iuris-mortis", "dead-bate", "innovamp-ai"],
  };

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

  it("ignores unknown association ids and still draws a creature", () => {
    const html = renderToStaticMarkup(
      <Creature id="x" name="Lonely" associationIds={["not-a-real-id"]} />,
    );
    expect(html).toContain('aria-label="Creature drawing of Lonely"');
    expect(html).toContain("<path");
  });
});
