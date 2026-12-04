import { describe, expect, it } from "vitest";
import { MENU_SECTIONS, menuTransition } from "./site-menu";

// Phase 8, requirements 2 and 3.4: open/close rules of the site menu, which
// holds the theme picker.
describe("menuTransition", () => {
  it("closes and returns focus to the menu button when a theme is chosen (req 2.1)", () => {
    expect(menuTransition(true, "themeChosen")).toEqual({ open: false, focus: "button" });
  });

  it("closes on Escape and returns focus to the button (req 2.2)", () => {
    expect(menuTransition(true, "escape")).toEqual({ open: false, focus: "button" });
  });

  it("closes on a click outside without stealing focus (req 2.2)", () => {
    expect(menuTransition(true, "outside")).toEqual({ open: false, focus: "none" });
  });

  it("opens with the button and focuses the first item; the button closes it again", () => {
    expect(menuTransition(false, "toggle")).toEqual({ open: true, focus: "first" });
    expect(menuTransition(true, "toggle")).toEqual({ open: false, focus: "none" });
  });

  it("closes without moving focus when focus leaves, a link is followed or the tour starts", () => {
    for (const event of ["focusLeft", "linkFollowed", "tourStarted"] as const) {
      expect(menuTransition(true, event), event).toEqual({ open: false, focus: "none" });
    }
  });

  it("never moves focus when the menu is already closed", () => {
    for (const event of ["escape", "themeChosen", "outside"] as const) {
      expect(menuTransition(false, event), event).toEqual({ open: false, focus: "none" });
    }
  });

  it("lists theme, language, tour and reset in that order (req 3.4)", () => {
    expect(MENU_SECTIONS).toEqual(["theme", "language", "tour", "reset"]);
  });
});
