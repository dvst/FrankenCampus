import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { tEn, withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
import Breadcrumbs from "./Breadcrumbs";
// Relative import: Vitest has no path aliases configured.
import { CREATURES_CRUMB, HOME_CRUMB } from "../../lib/nav";

// Requirement 3.2: inner pages show a breadcrumb trail.
describe("Breadcrumbs", () => {
  const html = renderToStaticMarkup(
    <Breadcrumbs t={tEn} items={[HOME_CRUMB, CREATURES_CRUMB, { label: "Robotics" }]} />,
  );

  it("is a labelled navigation landmark with an ordered list", () => {
    expect(html).toContain('<nav aria-label="Breadcrumb"');
    expect(html).toContain("<ol");
  });

  it("links every crumb but the last, which is the current page", () => {
    expect(html).toContain('href="/">Home</a>');
    expect(html).toContain('href="/creatures">Creatures</a>');
    expect(html).toContain('<span aria-current="page">Robotics</span>');
    expect(html).not.toContain(">Robotics</a>");
    expect(html.match(/aria-current/g)).toHaveLength(1);
  });

  it("hides the separators from screen readers", () => {
    expect(html.match(/aria-hidden="true">›</g)).toHaveLength(2);
  });

  it("renders nothing without items", () => {
    expect(renderToStaticMarkup(<Breadcrumbs t={tEn} items={[]} />)).toBe("");
  });
});
