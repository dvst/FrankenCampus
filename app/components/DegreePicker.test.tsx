import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
import DegreePicker, { filterDegrees } from "./DegreePicker";

function make(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: `d${i}`, name: `Degree ${i}` }));
}

// Requirements 3.3, 3.4, 3.6.
describe("filterDegrees", () => {
  it("matches by name, ignoring case and blank queries", () => {
    const items = make(12);
    expect(filterDegrees(items, "degree 1")).toHaveLength(3);
    expect(filterDegrees(items, "  ")).toHaveLength(12);
    expect(filterDegrees(items, "zzz")).toHaveLength(0);
  });
});

describe("DegreePicker", () => {
  const render = (n: number, selected: string) =>
    renderToStaticMarkup(
      <DegreePicker degrees={make(n)} selected={selected} onChange={() => {}} />,
    );

  it("renders a radio group with one radio per degree", () => {
    const html = render(3, "");
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html.match(/aria-checked="false"/g)).toHaveLength(3);
  });

  it("marks only the selected degree, with a check and text, not colour alone", () => {
    const html = render(3, "d1");
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).toContain("✓");
    expect(html).toContain("Selected");
  });

  it("shows the filter only above 8 items", () => {
    expect(render(8, "")).not.toContain('type="search"');
    expect(render(9, "")).toContain('type="search"');
  });
});
