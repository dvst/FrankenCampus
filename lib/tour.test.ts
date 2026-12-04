import { describe, expect, it } from "vitest";
import { createT } from "./i18n/translate";
import {
  TOUR_CLOSED,
  TOUR_STEPS,
  createTourStore,
  currentStep,
  navAnchor,
  placeBubble,
  tourReducer,
} from "./tour";

// Phase 8, requirement 3.4: "Take the tour" in the site menu.
describe("tour steps", () => {
  it("has translated text for every step in both languages", () => {
    for (const locale of ["en", "es"] as const) {
      const t = createT(locale);
      for (const steps of Object.values(TOUR_STEPS)) {
        for (const step of steps) {
          expect(t(step.titleKey), step.titleKey).not.toBe(step.titleKey);
          expect(t(step.bodyKey), step.bodyKey).not.toBe(step.bodyKey);
        }
      }
    }
  });

  it("points nav steps at the anchors NavLink sets", () => {
    expect(navAnchor("/creatures")).toBe("nav-creatures");
    expect(navAnchor("/lab")).toBe("nav-lab");
    expect(navAnchor("/author")).toBe("nav-author");
  });
});

describe("tourReducer", () => {
  it("starts at step 0, moves forward and back, and ends after the last step", () => {
    let state = tourReducer(TOUR_CLOSED, { type: "start", kind: "student" });
    expect(state).toEqual({ open: true, kind: "student", step: 0 });
    state = tourReducer(state, { type: "back" });
    expect(state).toMatchObject({ step: 0 });
    const total = TOUR_STEPS.student.length;
    for (let i = 1; i < total; i++) state = tourReducer(state, { type: "next" });
    expect(state).toMatchObject({ step: total - 1 });
    expect(tourReducer(state, { type: "next" })).toEqual(TOUR_CLOSED);
  });

  it("closes on close, and ignores next or back when closed", () => {
    const open = tourReducer(TOUR_CLOSED, { type: "start", kind: "author" });
    expect(tourReducer(open, { type: "close" })).toEqual(TOUR_CLOSED);
    expect(tourReducer(TOUR_CLOSED, { type: "next" })).toEqual(TOUR_CLOSED);
    expect(currentStep(TOUR_CLOSED)).toBeNull();
    expect(currentStep(open)).toBe(TOUR_STEPS.author[0]);
  });

  it("store notifies listeners only on a change", () => {
    const store = createTourStore();
    let calls = 0;
    store.subscribe(() => calls++);
    store.dispatch({ type: "close" });
    expect(calls).toBe(0);
    store.dispatch({ type: "start", kind: "student" });
    expect(calls).toBe(1);
    expect(store.get()).toMatchObject({ open: true });
  });
});

describe("placeBubble", () => {
  const viewport = { width: 400, height: 800 };
  const bubble = { width: 300, height: 150 };

  it("goes below the anchor and stays inside the viewport", () => {
    const pos = placeBubble({ top: 10, left: 380, width: 20, height: 36 }, bubble, viewport);
    expect(pos.placement).toBe("below");
    expect(pos.top).toBe(10 + 36 + 12);
    expect(pos.left).toBe(400 - 300 - 8);
  });

  it("goes above when there is no room below", () => {
    const pos = placeBubble({ top: 700, left: 0, width: 50, height: 40 }, bubble, viewport);
    expect(pos.placement).toBe("above");
    expect(pos.top).toBe(700 - 12 - 150);
    expect(pos.left).toBe(8);
  });
});
