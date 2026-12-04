import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { tEn, withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
import Tooltip, { type TooltipAlign } from "./Tooltip";
import DisabledAction from "./DisabledAction";
import RoleBadge from "./RoleBadge";
import StatusStepper from "./StatusStepper";
import { stepsFor } from "../../lib/stepper";
import type { CreatureStatus } from "../../lib/types";

// Task 2 of phase-7-tooltip-prerender-fix: preservation. Every case uses
// inputs the bug does not touch (resolved element children) and must pass on
// the unfixed code and after the fix.
// fast-check, jsdom and a client renderer are not installed, so hover, focus,
// blur and Escape state changes cannot be driven here. These tests cover the
// server-rendered state those transitions start from: closed, text in the
// HTML, one tab stop, and the aria-describedby link.

const FOCUSABLE = /<(button|a|input|select|textarea)\b|tabindex="0"/gi;

function tooltipId(html: string) {
  return /id="([^"]+)"[^>]*role="tooltip"/.exec(html)?.[1];
}

// **Validates: Requirements 3.1, 3.2, 3.3, 3.4**
describe("Tooltip with a resolved element child (preservation)", () => {
  it("merges an existing aria-describedby with the tooltip id", () => {
    const html = renderToStaticMarkup(
      <Tooltip content="Help">
        <button type="button" aria-describedby="a">
          go
        </button>
      </Tooltip>,
    );
    const id = tooltipId(html)!;
    expect(id).toBeTruthy();
    expect(html).toContain(`aria-describedby="a ${id}"`);
  });

  it("uses only the tooltip id when the child has no aria-describedby", () => {
    const html = renderToStaticMarkup(
      <Tooltip content="Help">
        <button type="button">go</button>
      </Tooltip>,
    );
    const id = tooltipId(html)!;
    expect(html).toContain(`aria-describedby="${id}"`);
  });

  it("keeps the text in the HTML and hidden while closed, for every alignment", () => {
    const aligns: TooltipAlign[] = ["start", "center", "end"];
    for (const align of aligns) {
      for (const text of ["Help", "A longer, explanatory sentence.", "x"]) {
        const html = renderToStaticMarkup(
          <Tooltip content={text} align={align}>
            <button type="button">go</button>
          </Tooltip>,
        );
        expect(html).toMatch(/role="tooltip"[^>]*hidden|hidden=""[^>]*role="tooltip"/);
        expect(html).toContain(text);
        expect(html.match(/role="tooltip"/g)).toHaveLength(1);
      }
    }
  });

  it("adds no tab stop of its own: one trigger for one child", () => {
    const html = renderToStaticMarkup(
      <Tooltip content="Help">
        <button type="button">go</button>
      </Tooltip>,
    );
    expect(html.match(FOCUSABLE)).toHaveLength(1);
    expect(html).not.toContain("tabindex");
  });

  it("keeps a tabIndex=0 span child as the single tab stop", () => {
    const html = renderToStaticMarkup(
      <Tooltip content="Help">
        <span tabIndex={0}>badge</span>
      </Tooltip>,
    );
    expect(html.match(FOCUSABLE)).toHaveLength(1);
    expect(html).toContain(`aria-describedby="${tooltipId(html)}"`);
  });

  it("gives each tooltip instance its own id", () => {
    const html = renderToStaticMarkup(
      <>
        <Tooltip content="One">
          <button type="button">1</button>
        </Tooltip>
        <Tooltip content="Two">
          <button type="button">2</button>
        </Tooltip>
      </>,
    );
    const ids = [...html.matchAll(/id="([^"]+)"[^>]*role="tooltip"/g)].map(
      (m) => m[1],
    );
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});

// **Validates: Requirements 3.1, 3.3, 3.4**
describe("DisabledAction (preservation)", () => {
  const html = renderToStaticMarkup(
    <DisabledAction label="Approve" reason="Only authors can approve." />,
  );

  it("renders an aria-disabled button, not a disabled one", () => {
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toMatch(/<button[^>]*\sdisabled/);
    expect(html).toContain("Approve");
  });

  it("links the button to a hidden tooltip with the reason", () => {
    const id = tooltipId(html)!;
    expect(html).toContain(`aria-describedby="${id}"`);
    expect(html).toContain("Only authors can approve.");
    expect(html).toMatch(/role="tooltip"[^>]*hidden|hidden=""[^>]*role="tooltip"/);
  });

  it("has exactly one tab stop", () => {
    expect(html.match(FOCUSABLE)).toHaveLength(1);
  });
});

// **Validates: Requirements 3.2, 3.5**
describe("Tooltip styles (preservation)", () => {
  const css = readFileSync(
    new URL("./Tooltip.module.css", import.meta.url),
    "utf8",
  );

  it("hides a closed tooltip with display: none", () => {
    expect(css).toMatch(/\.tooltip\[hidden\]\s*{\s*display:\s*none/);
  });

  it("starts no animation or transition outside a no-preference media query", () => {
    const outside = css.replace(
      /@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*{(?:[^{}]*{[^{}]*})*[^{}]*}/g,
      "",
    );
    expect(outside).not.toMatch(/\banimation\b|\btransition\b/);
  });
});

// **Validates: Requirements 3.1, 3.2, 3.3, 3.4**
describe("RoleBadge and StatusStepper output (preservation)", () => {
  it("RoleBadge: one tab stop, linked to a hidden tooltip", () => {
    for (const role of ["student", "author"] as const) {
      const html = renderToStaticMarkup(<RoleBadge t={tEn} role={role} />);
      expect(html.match(FOCUSABLE)).toHaveLength(1);
      expect(html).toContain(`aria-describedby="${tooltipId(html)}"`);
      expect(html).toMatch(/role="tooltip"[^>]*hidden|hidden=""[^>]*role="tooltip"/);
    }
  });

  it("StatusStepper: one tab stop and one linked tooltip per stage", () => {
    const statuses: CreatureStatus[] = [
      "proposed",
      "voted",
      "stitching",
      "alive",
    ];
    for (const status of statuses) {
      for (const compact of [false, true]) {
        const html = renderToStaticMarkup(
          <StatusStepper t={tEn} status={status} compact={compact} />,
        );
        const stages = stepsFor(status, tEn);
        expect(html.match(FOCUSABLE)).toHaveLength(stages.length);
        const ids = [...html.matchAll(/id="([^"]+)"[^>]*role="tooltip"/g)].map(
          (m) => m[1],
        );
        expect(ids).toHaveLength(stages.length);
        for (const id of ids) expect(html).toContain(`aria-describedby="${id}"`);
        for (const stage of stages) expect(html).toContain(stage.tooltip.replace(/'/g, "&#x27;"));
        expect(
          (html.match(/aria-current="step"/g) ?? []).length,
        ).toBe(stages.filter((st) => st.state === "current").length);
      }
    }
  });
});
