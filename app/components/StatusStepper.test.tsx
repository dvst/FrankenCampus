import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { tEn, withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
import StatusStepper from "./StatusStepper";

// Requirement 5.1 to 5.3: four stages in an ordered list, current stage with
// aria-current="step", icon and label always visible, one focusable tooltip
// trigger per stage wired with aria-describedby.
const LABELS = ["Proposed", "Voted", "Stitching", "Alive"];

describe("StatusStepper", () => {
  for (const compact of [false, true]) {
    describe(compact ? "compact" : "full", () => {
      const html = renderToStaticMarkup(
        <StatusStepper t={tEn} status="stitching" compact={compact} />,
      );

      it("renders the four stages as an ordered list", () => {
        expect(html).toMatch(/^<ol[^>]*aria-label="Creature status"/);
        expect(html.match(/<li /g)).toHaveLength(4);
      });

      it("shows an icon and a text label for every stage", () => {
        for (const label of LABELS) expect(html).toContain(`>${label}</span>`);
        for (const icon of ["💡", "🗳️", "🧵", "⚡"]) expect(html).toContain(icon);
      });

      it("marks only the current stage with aria-current=step", () => {
        expect(html.match(/aria-current="step"/g)).toHaveLength(1);
        expect(html).toMatch(/aria-current="step"[^]*?>Stitching</);
        expect(html).toContain("(done)");
        expect(html).toContain("(current stage)");
        expect(html).toContain("(upcoming)");
      });

      it("gives each stage a focusable trigger described by its tooltip", () => {
        expect(html.match(/tabindex="0"/g)).toHaveLength(4);
        const describedBy = [...html.matchAll(/aria-describedby="([^"]+)"/g)].map(
          (m) => m[1],
        );
        const tooltipIds = [...html.matchAll(/id="([^"]+)" role="tooltip"/g)].map(
          (m) => m[1],
        );
        expect(describedBy).toHaveLength(4);
        expect(describedBy).toEqual(tooltipIds);
        expect(html).toContain("Associations are building it.");
      });

      it("does not include the detail-page next-step text", () => {
        expect(html).not.toContain("What can I do now?");
      });
    });
  }
});
