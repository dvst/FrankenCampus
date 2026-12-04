import { describe, expect, it } from "vitest";
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Tooltip from "./Tooltip";

// Task 1 of phase-7-tooltip-prerender-fix: bug condition exploration.
// Tooltip must tolerate children that are not resolved elements (for example
// a lazy reference sent by a server component) and still expose exactly one
// focusable trigger linked to the role="tooltip" element.
// Loose alias: the children and `wrapTrigger` shapes under test are outside the
// current prop types on purpose.
const LooseTooltip = Tooltip as unknown as ComponentType<
  Record<string, unknown>
>;

const lazyLike = {
  $$typeof: Symbol.for("react.lazy"),
  _payload: { status: "pending" },
  _init: () => null,
};

function assertTriggerLinked(html: string) {
  const tooltipId = /id="([^"]+)"[^>]*role="tooltip"/.exec(html)?.[1];
  expect(tooltipId, "tooltip element with an id").toBeTruthy();

  // Count focusable triggers outside the tooltip bubble.
  const focusable = html.match(/<(button|a|input|select|textarea)\b|tabindex="0"/gi);
  expect(focusable ?? []).toHaveLength(1);

  const trigger = /<[^>]*aria-describedby="([^"]*)"[^>]*>/.exec(html);
  expect(trigger, "element with aria-describedby").toBeTruthy();
  expect(trigger![1].split(" ")).toContain(tooltipId);
}

// **Validates: Requirements 1.1, 1.2, 2.1, 2.2**
describe("Tooltip with non-element children (bug condition)", () => {
  it("renders a lazy-style child without throwing", () => {
    let html = "";
    expect(() => {
      html = renderToStaticMarkup(
        <LooseTooltip content="Help">{lazyLike}</LooseTooltip>,
      );
    }).not.toThrow();
    assertTriggerLinked(html);
  });

  it("renders a string child without throwing", () => {
    let html = "";
    expect(() => {
      html = renderToStaticMarkup(<LooseTooltip content="Help">text</LooseTooltip>);
    }).not.toThrow();
    assertTriggerLinked(html);
  });

  it("supports wrapTrigger with plain content", () => {
    let html = "";
    expect(() => {
      html = renderToStaticMarkup(
        <LooseTooltip wrapTrigger content="Help">
          label
        </LooseTooltip>,
      );
    }).not.toThrow();
    assertTriggerLinked(html);
  });
});
