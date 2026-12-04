"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import {
  FALLBACK_ANCHOR,
  TOUR_CLOSED,
  TOUR_STEPS,
  currentStep,
  placeBubble,
  tourStore,
  type TourAnchor,
} from "../../lib/tour";
import { useT } from "./I18nProvider";
import styles from "./Tour.module.css";

// Onboarding tour bubble (Phase 6 requirement 9, started from the site menu
// or the first-visit toast in Phase 8). A non-modal dialog next to a real
// top bar element, which gets a highlight ring (data-tour-active). The page
// stays usable: no backdrop, nothing else is blocked. Keyboard: focus moves
// to the bubble when it opens and on every step, so screen readers read the
// new step; Tab reaches Back, Next or Done and Skip; Escape or Skip ends the
// tour and returns focus to the menu button. Steps and placement are in
// lib/tour.ts. Nothing is stored, so blocked localStorage does not matter.
export default function Tour() {
  const t = useT();
  const state = useSyncExternalStore(tourStore.subscribe, tourStore.get, () => TOUR_CLOSED);
  const step = currentStep(state);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const bodyId = `${baseId}-body`;

  useLayoutEffect(() => {
    if (!step) return;
    const anchor = findAnchor(step.anchor);
    anchor?.setAttribute("data-tour-active", "");
    function place() {
      const bubble = bubbleRef.current;
      if (!anchor || !bubble) return;
      const r = anchor.getBoundingClientRect();
      setPosition(
        placeBubble(
          { top: r.top, left: r.left, width: r.width, height: r.height },
          { width: bubble.offsetWidth, height: bubble.offsetHeight },
          { width: window.innerWidth, height: window.innerHeight },
        ),
      );
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, { passive: true });
    return () => {
      anchor?.removeAttribute("data-tour-active");
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place);
    };
  }, [step]);

  // New step: the bubble takes focus, so its title and text are announced.
  useEffect(() => {
    if (step) bubbleRef.current?.focus({ preventScroll: true });
  }, [step]);

  if (!state.open || !step) return null;
  const total = TOUR_STEPS[state.kind].length;
  const last = state.step === total - 1;

  function end() {
    tourStore.dispatch({ type: "close" });
    document.querySelector<HTMLElement>(`[data-tour="${FALLBACK_ANCHOR}"]`)?.focus();
  }

  function next() {
    if (last) end();
    else tourStore.dispatch({ type: "next" });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      end();
    }
  }

  return (
    <div
      ref={bubbleRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      tabIndex={-1}
      className={styles.bubble}
      // Transparent (still focusable) until the first measurement places it.
      style={position ? { top: position.top, left: position.left } : { top: 0, left: 0, opacity: 0 }}
      onKeyDown={onKeyDown}
    >
      <p className={styles.progress}>
        {t("tour.label")} · {t("tour.progress", { current: state.step + 1, total })}
      </p>
      <p id={titleId} className={styles.title}>
        {t(step.titleKey)}
      </p>
      <p id={bodyId} className={styles.body}>
        {t(step.bodyKey)}
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.skip} onClick={end}>
          {t("tour.skip")}
        </button>
        <span className={styles.spacer} />
        {state.step > 0 && (
          <button
            type="button"
            className={styles.button}
            onClick={() => tourStore.dispatch({ type: "back" })}
          >
            {t("tour.back")}
          </button>
        )}
        <button type="button" className={`${styles.button} ${styles.primary}`} onClick={next}>
          {last ? t("tour.done") : t("tour.next")}
        </button>
      </div>
    </div>
  );
}

/** The visible element for `anchor`, or the menu button when it is hidden (links in the closed mobile menu). */
function findAnchor(anchor: TourAnchor): HTMLElement | null {
  const visible = (id: string) =>
    [...document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`)].find(
      (el) => el.getClientRects().length > 0,
    ) ?? null;
  return visible(anchor) ?? visible(FALLBACK_ANCHOR);
}
