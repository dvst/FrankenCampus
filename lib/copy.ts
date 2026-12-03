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
