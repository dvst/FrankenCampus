import { describe, expect, it } from "vitest";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AliveFlash from "./AliveFlash";

// Requirement 7.4: the alive flash is a key moment, not a property of every
// alive creature on screen.

const render = (el: ReactElement) => renderToStaticMarkup(el);

describe("AliveFlash", () => {
  it("flashes an alive creature when its page asks for it on mount", () => {
    const html = render(
      <AliveFlash status="alive" flashOnMount>
        <i>sprite</i>
      </AliveFlash>,
    );
    expect(html).toContain("alive-flash");
    expect(html).toContain('data-alive-flash="on"');
    expect(html).toContain("<i>sprite</i>");
  });

  it("does not flash an alive creature that is just listed", () => {
    expect(render(<AliveFlash status="alive">x</AliveFlash>)).not.toContain(
      "alive-flash",
    );
  });

  it("does not flash a creature that is not alive", () => {
    expect(
      render(
        <AliveFlash status="stitching" flashOnMount>
          x
        </AliveFlash>,
      ),
    ).not.toContain("alive-flash");
  });
});
