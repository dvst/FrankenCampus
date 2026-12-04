// Open/close rules of the site menu in the top bar (Phase 8, requirements 2
// and 3.4). Kept free of React and the DOM so the behaviour can be unit tested.
//
// The menu is a disclosure: a button with aria-expanded and aria-controls
// that shows a non-modal panel. It is not an ARIA menu (role="menu"), because
// the panel holds a radio group of themes, the EN / ES toggle buttons, links
// and a confirmation form; role="menu" would only allow menuitems and would
// take over the arrow keys that the theme radio group needs.

export type MenuEvent =
  /** The menu button was pressed. */
  | "toggle"
  /** Escape inside the menu. */
  | "escape"
  /** A pointer went down outside the menu. */
  | "outside"
  /** Keyboard focus moved to something outside the menu (Tab past the end). */
  | "focusLeft"
  /** A theme swatch was clicked or activated with Enter or Space. */
  | "themeChosen"
  /** A link inside the panel was followed. */
  | "linkFollowed"
  /** "Take the tour": the tour bubble takes focus next. */
  | "tourStarted";

/** Where focus goes after the change. */
export type MenuFocus = "button" | "first" | "none";

export type MenuChange = { open: boolean; focus: MenuFocus };

const CLOSED_STAY: MenuChange = { open: false, focus: "none" };
const CLOSED_TO_BUTTON: MenuChange = { open: false, focus: "button" };

/** The menu state after `event`, given whether it is open now. */
export function menuTransition(open: boolean, event: MenuEvent): MenuChange {
  switch (event) {
    case "toggle":
      // Opening moves focus to the first item; closing with the button
      // leaves focus on the button, where it already is.
      return open ? CLOSED_STAY : { open: true, focus: "first" };
    case "escape":
    case "themeChosen":
      // Requirement 2.1 and 2.2: close and give focus back to the button.
      return open ? CLOSED_TO_BUTTON : CLOSED_STAY;
    case "outside":
    case "focusLeft":
    case "linkFollowed":
    case "tourStarted":
      // Focus is already somewhere else (or about to be): do not steal it.
      return CLOSED_STAY;
  }
}

/** Order of the sections in the panel (requirement 3.4); links come first on mobile. */
export const MENU_SECTIONS = ["theme", "language", "tour", "reset"] as const;
export type MenuSection = (typeof MENU_SECTIONS)[number];
