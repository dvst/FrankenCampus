// Living creatures (Phase 8, requirement 4). Pure helpers for the drawing in
// app/components/Creature.tsx: which status class it gets, the per-creature
// animation offset, and one shared IntersectionObserver that marks drawings
// off screen with `data-paused` so their CSS animations stop.
//
// The animations themselves live in app/components/Creature.module.css,
// inside `prefers-reduced-motion: no-preference`, and only animate transform
// and opacity.

// Relative imports: Vitest has no path aliases configured.
import { fnv1a } from "./creature";
import type { CreatureStatus } from "./types";

/** Wrapper class by status: `creature--alive`, `creature--stitching`, ... */
export function creatureMotionClass(status: CreatureStatus | undefined): string | undefined {
  return status ? `creature--${status}` : undefined;
}

/** Only Alive and Stitching creatures move; Proposed and Voted stay still. */
export function isAnimatedStatus(status: CreatureStatus | undefined): boolean {
  return status === "alive" || status === "stitching";
}

/** Longest offset, in milliseconds. */
export const MAX_OFFSET_MS = 3000;

/**
 * Animation offset for one creature, 0 to 3 s, from its id. Used as a
 * negative animation-delay, so a grid of creatures starts mid-cycle and out of
 * sync, and the same creature always moves the same way.
 */
export function motionOffsetSeconds(id: string): number {
  return (fnv1a(`${id}:motion`) % (MAX_OFFSET_MS + 1)) / 1000;
}

/** The `--offset` custom property value, e.g. "1.234s". */
export function motionOffset(id: string): string {
  return `${motionOffsetSeconds(id).toFixed(3)}s`;
}

export const PAUSED_ATTRIBUTE = "data-paused";

/** The element methods the pause observer uses (a DOM Element has them). */
export type Pausable = {
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
};

type ObserverEntry = { target: unknown; isIntersecting: boolean };
type Observer = { observe(target: never): void; unobserve(target: never): void };
export type ObserverConstructor = new (
  callback: (entries: ObserverEntry[]) => void,
  options?: { rootMargin?: string },
) => Observer;

export type PauseObserver = {
  /** Starts watching; returns a function that stops and un-pauses. */
  watch(element: Pausable): () => void;
};

/**
 * One observer for every drawing on the page: off screen sets
 * `data-paused`, back on screen removes it.
 */
export function createPauseObserver(Ctor: ObserverConstructor): PauseObserver {
  const observer = new Ctor(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target as Pausable;
        if (entry.isIntersecting) el.removeAttribute(PAUSED_ATTRIBUTE);
        else el.setAttribute(PAUSED_ATTRIBUTE, "");
      }
    },
    // Resume a little before the drawing scrolls into view.
    { rootMargin: "100px" },
  );
  return {
    watch(element) {
      observer.observe(element as never);
      return () => {
        observer.unobserve(element as never);
        element.removeAttribute(PAUSED_ATTRIBUTE);
      };
    },
  };
}

let shared: PauseObserver | null = null;

/**
 * Pauses the element's animations while it is off screen, with the page's
 * shared observer. Without IntersectionObserver (old browsers, the server)
 * nothing is paused.
 */
export function pauseWhenOffscreen(element: Pausable): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};
  shared ??= createPauseObserver(IntersectionObserver as unknown as ObserverConstructor);
  return shared.watch(element);
}
