import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import AssociationBadge from "./AssociationBadge";
import { getAssociations } from "../../lib/static-data";

// Requirement 5.5: the badge tooltip shows name and tagline.
describe("AssociationBadge", () => {
  it("uses name and tagline as its tooltip and keeps the name as label", () => {
    const a = getAssociations()[0];
    const html = renderToStaticMarkup(<AssociationBadge association={a} />);
    expect(html).toContain(`title="${a.name}: ${a.tagline}"`);
    expect(html).toContain(`aria-label="${a.name}"`);
  });
});
