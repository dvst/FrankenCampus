"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
// Relative import so the unit test can load it without the "@/" alias.
import { pauseWhenOffscreen } from "../../lib/creature-motion";

// The only client part of the creature drawing (Phase 8, requirement 4.5):
// the tile around the SVG. While the creature is animated it joins the page's
// shared IntersectionObserver, which sets `data-paused` off screen so the CSS
// animations stop (`animation-play-state: paused` in Creature.module.css).
// The drawing itself stays a plain component that works on the server.
export default function CreatureMotion({
  animated,
  className,
  style,
  children,
}: {
  animated: boolean;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!animated || !el) return;
    return pauseWhenOffscreen(el);
  }, [animated]);
  return (
    <span ref={ref} className={className} style={style} data-creature>
      {children}
    </span>
  );
}
