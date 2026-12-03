"use client";

import { useState, type AnimationEvent, type ReactNode } from "react";
// Relative imports so the unit test can load it without the "@/" alias.
import { startsAliveFlash } from "../../lib/motion";
import type { CreatureStatus } from "../../lib/types";
import styles from "./AliveFlash.module.css";

// Wraps whatever shows a creature's state and flashes it once at the key
// moment it is alive (requirement 7.4): when it is first shown alive, if
// `flashOnMount` is set (the detail page), or when its status turns alive
// between renders (the author panel after the last acceptance). Re-renders
// that keep it alive do not flash again. The `alive-flash` animation lives in
// app/globals.css inside `prefers-reduced-motion: no-preference`, so with
// reduced motion nothing moves and the class is inert.
export default function AliveFlash({
  status,
  flashOnMount = false,
  pill = false,
  children,
}: {
  status: CreatureStatus;
  flashOnMount?: boolean;
  /** Round ring for a pill-shaped child (the status pill). */
  pill?: boolean;
  children: ReactNode;
}) {
  const [shownStatus, setShownStatus] = useState(status);
  const [flashing, setFlashing] = useState(() =>
    startsAliveFlash(null, status, flashOnMount),
  );

  // Adjust state while rendering when the status prop changes (React's
  // recommended alternative to an effect for this).
  if (status !== shownStatus) {
    setShownStatus(status);
    if (startsAliveFlash(shownStatus, status, flashOnMount)) setFlashing(true);
  }

  function onAnimationEnd(event: AnimationEvent<HTMLSpanElement>) {
    if (event.target === event.currentTarget) setFlashing(false);
  }

  const base = pill ? `${styles.wrap} ${styles.pill}` : styles.wrap;
  return (
    <span
      className={flashing ? `${base} alive-flash` : base}
      data-alive-flash={flashing ? "on" : undefined}
      onAnimationEnd={onAnimationEnd}
    >
      {children}
    </span>
  );
}
