import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { tEn, withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
import DisabledAction from "./DisabledAction";
import RoleBadge from "./RoleBadge";

// Requirement 4.1 to 4.3: role badge with a one-line tooltip, and disabled
// actions that explain why. The tooltip is wired with aria-describedby.

function describedTooltip(html: string) {
  const describedBy = html.match(/aria-describedby="([^"]+)"/)?.[1];
  const tooltipId = html.match(/id="([^"]+)" role="tooltip"/)?.[1];
  return { describedBy, tooltipId };
}

describe("RoleBadge", () => {
  it("shows the student label and its one-line description", () => {
    const html = renderToStaticMarkup(<RoleBadge t={tEn} role="student" />);
    expect(html).toContain("Student");
    expect(html).toContain("You vote and propose creatures");
    expect(html).not.toContain("Association author");
  });

  it("shows the author label and its one-line description", () => {
    const html = renderToStaticMarkup(<RoleBadge t={tEn} role="author" />);
    expect(html).toContain("Association author");
    expect(html).toContain("You approve and stitch your association&#x27;s creatures");
  });

  it("is focusable and described by a tooltip that starts hidden", () => {
    const html = renderToStaticMarkup(<RoleBadge t={tEn} role="student" />);
    expect(html).toContain('tabindex="0"');
    const { describedBy, tooltipId } = describedTooltip(html);
    expect(tooltipId).toBeTruthy();
    expect(describedBy).toBe(tooltipId);
    expect(html).toMatch(/role="tooltip"[^>]*hidden=""/);
  });
});

describe("DisabledAction", () => {
  const html = renderToStaticMarkup(
    <DisabledAction label="Approve and stitch" reason="Only authors can." />,
  );

  it("stays focusable with aria-disabled instead of the disabled attribute", () => {
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toMatch(/<button[^>]* disabled=""/);
    expect(html).toContain("Approve and stitch");
  });

  it("explains why through its tooltip", () => {
    const { describedBy, tooltipId } = describedTooltip(html);
    expect(describedBy).toBe(tooltipId);
    expect(html).toContain("Only authors can.");
  });
});
