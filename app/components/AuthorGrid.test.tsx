import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
import AuthorGrid from "./AuthorGrid";

// Requirement 5.1, 5.3: status chips above the grid, one card per creature.
describe("AuthorGrid", () => {
  const html = renderToStaticMarkup(
    <AuthorGrid
      items={[
        { id: "a", status: "alive", node: <span>Card A</span> },
        { id: "b", status: "voted", toAnswer: true, node: <span>Card B</span> },
      ]}
    />,
  );

  it("renders one chip per filter with counts, To answer pressed by default", () => {
    expect(html.match(/<button/g)).toHaveLength(6);
    expect(html).toMatch(/aria-pressed="true"[^>]*>To answer <span[^>]*>1<\/span>/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>All <span[^>]*>2<\/span>/);
    expect(html).toMatch(/Alive <span[^>]*>1<\/span>/);
  });
  it("shows only the creatures to answer by default", () => {
    expect(html).toContain("Card B");
    expect(html).not.toContain("Card A");
    expect(html.match(/<li /g)).toHaveLength(1);
  });
});
