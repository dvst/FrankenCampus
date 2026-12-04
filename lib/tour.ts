// Onboarding tour (Phase 6 requirement 9, relaunched from the site menu in
// Phase 8 requirement 3.4): 4 short steps per role, each a bubble anchored to
// a real element of the top bar, so the tour works from any page. Steps,
// state changes and bubble placement live here, free of React and the DOM,
// so they can be unit tested. app/components/Tour.tsx draws the bubble.

import type { MessageKey } from "./i18n/format";
import type { Role } from "./role";

/** Value of the data-tour attribute on the element a step points at. */
export type TourAnchor = "persona" | "nav-creatures" | "nav-lab" | "nav-author" | "menu";

export type TourStep = { anchor: TourAnchor; titleKey: MessageKey; bodyKey: MessageKey };

/** The anchor every step falls back to when its own element is hidden (mobile menu closed). */
export const FALLBACK_ANCHOR: TourAnchor = "menu";

export const TOUR_STEPS: Record<Role, readonly TourStep[]> = {
  student: [
    { anchor: "persona", titleKey: "tour.student.persona.title", bodyKey: "tour.student.persona.body" },
    { anchor: "nav-creatures", titleKey: "tour.student.creatures.title", bodyKey: "tour.student.creatures.body" },
    { anchor: "nav-lab", titleKey: "tour.student.lab.title", bodyKey: "tour.student.lab.body" },
    { anchor: "menu", titleKey: "tour.menu.title", bodyKey: "tour.menu.body" },
  ],
  author: [
    { anchor: "persona", titleKey: "tour.author.persona.title", bodyKey: "tour.author.persona.body" },
    { anchor: "nav-author", titleKey: "tour.author.panel.title", bodyKey: "tour.author.panel.body" },
    { anchor: "nav-creatures", titleKey: "tour.author.creatures.title", bodyKey: "tour.author.creatures.body" },
    { anchor: "menu", titleKey: "tour.menu.title", bodyKey: "tour.menu.body" },
  ],
};

/** data-tour value of a main menu link: "/creatures" gives "nav-creatures". */
export function navAnchor(href: string): string {
  return `nav-${href.replace(/^\//, "") || "home"}`;
}

export type TourState = { open: false } | { open: true; kind: Role; step: number };
export type TourAction =
  | { type: "start"; kind: Role }
  | { type: "next" }
  | { type: "back" }
  | { type: "close" };

export const TOUR_CLOSED: TourState = { open: false };

export function tourReducer(state: TourState, action: TourAction): TourState {
  if (action.type === "start") return { open: true, kind: action.kind, step: 0 };
  if (!state.open || action.type === "close") return TOUR_CLOSED;
  const last = TOUR_STEPS[state.kind].length - 1;
  if (action.type === "next") {
    // "Done" on the last step ends the tour.
    return state.step >= last ? TOUR_CLOSED : { ...state, step: state.step + 1 };
  }
  return { ...state, step: Math.max(0, state.step - 1) };
}

/** The step shown for `state`, or null when the tour is closed. */
export function currentStep(state: TourState): TourStep | null {
  return state.open ? (TOUR_STEPS[state.kind][state.step] ?? null) : null;
}

/** Shared tour state: the menu and the first-visit toast start it, <Tour> shows it. */
export function createTourStore() {
  let state: TourState = TOUR_CLOSED;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispatch(action: TourAction) {
      const next = tourReducer(state, action);
      if (next === state) return;
      state = next;
      listeners.forEach((l) => l());
    },
  };
}

export const tourStore = createTourStore();

/**
 * Role of the persona pill in the top bar (its data-persona-kind), so the
 * tour fits the visitor; Student when the pill is not there. Browser only.
 */
export function pagePersonaKind(): Role {
  const pill = document.querySelector<HTMLElement>('[data-tour="persona"]');
  return pill?.dataset.personaKind === "author" ? "author" : "student";
}

/** Starts the tour for the persona shown in the top bar. Browser only. */
export function startTour(): void {
  tourStore.dispatch({ type: "start", kind: pagePersonaKind() });
}

type Rect = { top: number; left: number; width: number; height: number };
type Size = { width: number; height: number };

/**
 * Position (viewport pixels, for position: fixed) of a bubble next to its
 * anchor: below it when there is room, above it otherwise, centred on the
 * anchor and kept `margin` pixels inside the viewport.
 */
export function placeBubble(
  anchor: Rect,
  bubble: Size,
  viewport: Size,
  gap = 12,
  margin = 8,
): { top: number; left: number; placement: "below" | "above" } {
  const below = anchor.top + anchor.height + gap;
  const fitsBelow = below + bubble.height <= viewport.height - margin;
  const above = anchor.top - gap - bubble.height;
  const placement = fitsBelow || above < margin ? "below" : "above";
  const top = placement === "below" ? below : above;
  const centred = anchor.left + anchor.width / 2 - bubble.width / 2;
  const maxLeft = Math.max(margin, viewport.width - bubble.width - margin);
  const left = Math.min(Math.max(centred, margin), maxLeft);
  return { top: Math.round(top), left: Math.round(left), placement };
}
