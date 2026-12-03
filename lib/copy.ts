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

// Status stepper (requirement 5). One entry per stage, in order. The database
// status values (creatures.status check constraint) map 1:1 to these stages.
// `tooltip` is the one line shown on hover and keyboard focus; the icon and
// the label are always both visible, so no stage relies on colour alone.
export const STATUS_STEPS = [
  {
    status: "proposed",
    icon: "💡",
    label: "Proposed",
    tooltip: "Someone had the idea; it needs votes.",
  },
  {
    status: "voted",
    icon: "🗳️",
    label: "Voted",
    tooltip: "It reached the votes; waiting for associations.",
  },
  {
    status: "stitching",
    icon: "🧵",
    label: "Stitching",
    tooltip: "Associations are building it.",
  },
  {
    status: "alive",
    icon: "⚡",
    label: "Alive",
    tooltip: "It's alive! Now a real project.",
  },
] as const;

export const STATUS_STEPPER_COPY = {
  label: "Creature status",
  // Visually hidden suffixes, so screen readers hear the state of each stage.
  done: "(done)",
  current: "(current stage)",
  upcoming: "(upcoming)",
} as const;

// "What can I do now?" on the creature detail page only (requirement 5.4).
// `student` is shown to everyone; `author` replaces it for authors of one of
// the creature's associations while it takes responses.
export const NEXT_STEP_COPY = {
  heading: "What can I do now?",
  student: {
    proposed:
      "Vote for it so it reaches the votes it needs, or propose your own creature in the Lab.",
    voted:
      "It has its votes. You can still vote to show support while the associations decide.",
    stitching:
      "Follow along while the associations build it. Your vote still shows support.",
    alive:
      "It's a real project now. Vote to cheer it on and look out for it on campus.",
  },
  author: {
    voted:
      "Your association can approve and stitch it from your author panel.",
    stitching:
      "Your association can still respond from your author panel while it is built.",
  },
} as const;
