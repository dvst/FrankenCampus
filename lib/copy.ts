// Centralised user-facing microcopy. Task 8.2 moves the remaining strings here.

export const NOT_FOUND_COPY = {
  icon: "🪦",
  title: "This page is in the graveyard",
  body: "The page you were looking for is buried, or it never lived.",
  home: "Back to home",
} as const;

export const ERROR_COPY = {
  icon: "🪦",
  title: "The graveyard is unreachable",
  body: "We could not load this page. Check your connection and try again.",
  retry: "Retry",
  home: "Back to home",
} as const;

export const MENU_COPY = {
  button: "Menu",
} as const;

// Role badge next to the menu (requirement 4.1, 4.2). `can` is the one line
// shown in the badge tooltip.
export const ROLE_COPY = {
  student: {
    icon: "🎓",
    label: "Student",
    can: "You vote and propose creatures",
  },
  author: {
    icon: "🧵",
    label: "Association author",
    can: "You approve and stitch your association's creatures",
  },
  // Visually hidden prefix, so screen readers announce "Your role: Student".
  prefix: "Your role:",
} as const;

// Actions limited by role (requirement 4.3). `why*` is the tooltip text of
// the disabled action.
export const STITCH_ACTION_COPY = {
  label: "Approve and stitch",
  whyStudent: "Only association authors can approve and stitch creatures.",
  whyOtherAssociation:
    "Only authors of this creature's associations can approve and stitch it.",
} as const;

// Short messages for the codes returned by the stitch Server Action.
export const STITCH_ERROR_COPY = {
  invalid_input: "Couldn't save your response. Try again.",
  no_session: "Sign in as an association author to respond.",
  not_author: "Only authors of this creature's associations can respond.",
  not_open: "This creature can't receive responses at this stage.",
  stitch_failed: "Couldn't save your response. Try again.",
} as const;
