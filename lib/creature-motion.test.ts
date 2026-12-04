import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  MAX_OFFSET_MS,
  PAUSED_ATTRIBUTE,
  createPauseObserver,
  creatureMotionClass,
  isAnimatedStatus,
  motionOffset,
  motionOffsetSeconds,
  type ObserverConstructor,
} from "./creature-motion";

// Phase 8, requirement 4: status classes, per-creature offset, off-screen
// pause, and CSS that only animates transform and opacity behind
// prefers-reduced-motion.

describe("status class", () => {
  it("maps each status to its wrapper class", () => {
    expect(creatureMotionClass("alive")).toBe("creature--alive");
    expect(creatureMotionClass("stitching")).toBe("creature--stitching");
    expect(creatureMotionClass("proposed")).toBe("creature--proposed");
    expect(creatureMotionClass("voted")).toBe("creature--voted");
    expect(creatureMotionClass(undefined)).toBeUndefined();
  });

  it("animates only Alive and Stitching", () => {
    expect(isAnimatedStatus("alive")).toBe(true);
    expect(isAnimatedStatus("stitching")).toBe(true);
    expect(isAnimatedStatus("proposed")).toBe(false);
    expect(isAnimatedStatus("voted")).toBe(false);
    expect(isAnimatedStatus(undefined)).toBe(false);
  });
});

describe("motion offset", () => {
  const ids = Array.from({ length: 500 }, (_, i) => `creature-${i}-${(i * 7919).toString(36)}`);

  it("is deterministic and between 0 and 3 s for any id", () => {
    for (const id of [...ids, "", "demo-ai-on-trial"]) {
      const s = motionOffsetSeconds(id);
      expect(s).toBe(motionOffsetSeconds(id));
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(MAX_OFFSET_MS / 1000);
      expect(motionOffset(id)).toMatch(/^\d\.\d{3}s$/);
    }
  });

  it("spreads a grid out of sync", () => {
    const distinct = new Set(ids.map(motionOffset));
    expect(distinct.size).toBeGreaterThan(ids.length * 0.8);
  });
});

describe("pause observer", () => {
  type Entry = { target: unknown; isIntersecting: boolean };
  let fire: (entries: Entry[]) => void = () => {};
  const observed = new Set<unknown>();
  let instances = 0;
  class FakeObserver {
    constructor(callback: (entries: Entry[]) => void) {
      instances++;
      fire = callback;
    }
    observe(target: unknown) {
      observed.add(target);
    }
    unobserve(target: unknown) {
      observed.delete(target);
    }
  }
  const fakeElement = () => {
    const attrs = new Map<string, string>();
    return {
      attrs,
      setAttribute: (name: string, value: string) => void attrs.set(name, value),
      removeAttribute: (name: string) => void attrs.delete(name),
    };
  };

  it("sets data-paused off screen and removes it on screen, with one observer", () => {
    const pause = createPauseObserver(FakeObserver as unknown as ObserverConstructor);
    const a = fakeElement();
    const b = fakeElement();
    const stopA = pause.watch(a);
    pause.watch(b);
    expect(instances).toBe(1);
    expect(observed.has(a) && observed.has(b)).toBe(true);

    fire([
      { target: a, isIntersecting: false },
      { target: b, isIntersecting: true },
    ]);
    expect(a.attrs.has(PAUSED_ATTRIBUTE)).toBe(true);
    expect(b.attrs.has(PAUSED_ATTRIBUTE)).toBe(false);

    fire([{ target: a, isIntersecting: true }]);
    expect(a.attrs.has(PAUSED_ATTRIBUTE)).toBe(false);

    fire([{ target: a, isIntersecting: false }]);
    stopA();
    expect(observed.has(a)).toBe(false);
    expect(a.attrs.has(PAUSED_ATTRIBUTE)).toBe(false);
  });
});

describe("Creature.module.css motion", () => {
  const css = readFileSync(
    join(__dirname, "..", "app", "components", "Creature.module.css"),
    "utf8",
  ).replace(/\/\*[\s\S]*?\*\//g, "");

  /** Body of the block that starts at `start` (index of its "{"). */
  function blockAt(start: number): string {
    let depth = 0;
    for (let i = start; i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) return css.slice(start + 1, i);
    }
    throw new Error("unclosed block");
  }

  it("declares every animation inside prefers-reduced-motion: no-preference", () => {
    const start = css.indexOf("@media (prefers-reduced-motion: no-preference)");
    expect(start).toBeGreaterThan(-1);
    const guarded = blockAt(css.indexOf("{", start));
    const outside = css.replace(guarded, "").replace(/@keyframes[\s\S]*$/, "");
    expect(guarded).toMatch(/animation:\s*breathe/);
    expect(guarded).toMatch(/animation:\s*needle/);
    expect(guarded).toMatch(/animation-play-state:\s*paused/);
    expect(outside).not.toMatch(/animation/);
  });

  it("keeps a static glow for Alive with reduced motion", () => {
    const start = css.indexOf("@media (prefers-reduced-motion: reduce)");
    expect(start).toBeGreaterThan(-1);
    const reduce = blockAt(css.indexOf("{", start));
    expect(reduce).toContain("creature--alive");
    expect(reduce).toMatch(/drop-shadow\([^)]*var\(--ok\)\)/);
    expect(reduce).not.toMatch(/animation/);
  });

  it("animates only transform and opacity", () => {
    const keyframes = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)];
    expect(keyframes.map((k) => k[1])).toEqual(
      expect.arrayContaining(["breathe", "blink", "wiggle", "needle", "spark", "stitch-1", "stitch-5"]),
    );
    for (const k of keyframes) {
      const body = blockAt(k.index! + k[0].length - 1);
      const props = [...body.matchAll(/([\w-]+)\s*:/g)].map((m) => m[1]);
      expect(props.length).toBeGreaterThan(0);
      for (const prop of props) expect(["transform", "opacity"]).toContain(prop);
    }
  });
});
