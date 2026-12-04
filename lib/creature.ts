// Deterministic composed creature (phase 6, requirement 8.1 to 8.3).
// Pure functions only, so the same id renders the same creature on the server
// and in the browser, instantly and without any network call.
//
// The creature id seeds a random generator (FNV-1a hash -> mulberry32) that
// picks the body, head, eyes and mouth. Each association adds one accessory
// from its category (lib/creature-parts.ts), coloured with its own colour; the
// body and head take the first and second association colours.

// Relative import: Vitest has no path aliases configured.
import type { Translate } from "./i18n/format";
import {
  ACCESSORIES_BY_CATEGORY,
  BODIES,
  EYES,
  HEADS,
  MOUTHS,
  PATCH_POSITIONS,
  type Accessory,
  type Slot,
} from "./creature-parts";

/** The association fields a creature needs. */
export type CreatureAssociation = { id: string; category: string; color: string };

export type PlacedAccessory = {
  /** Accessory id from lib/creature-parts.ts, or "patch" for the fallback. */
  id: string;
  slot: Slot | "patch";
  /** Hand items: which hand holds it. Patches: index into PATCH_POSITIONS. */
  side?: "right" | "left";
  patchIndex?: number;
  associationId: string;
  category: string;
  color: string;
};

export type CreatureModel = {
  body: string;
  head: string;
  eyes: string;
  mouth: string;
  bodyColor: string;
  headColor: string;
  accessories: PlacedAccessory[];
};

// Used when a creature has no known association (theme primary and purple, CSS
// variables from styles/themes.css and app/globals.css).
export const DEFAULT_BODY_COLOR = "var(--acid)";
export const DEFAULT_HEAD_COLOR = "var(--purple)";

const HAND_SIDES = ["right", "left"] as const;

// FNV-1a, 32 bit.
export function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// mulberry32 seeded generator, returns floats in [0, 1).
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(list: readonly T[], rand: () => number): T {
  return list[Math.floor(rand() * list.length)];
}

function fits(a: Accessory, taken: ReadonlySet<Slot>, hands: number): boolean {
  return a.slot === "hand" ? hands < HAND_SIDES.length : !taken.has(a.slot);
}

// Above this many associations the exhaustive search is skipped (creatures
// have 2 or 3 associations; the search tries at most 2^n combinations).
const MAX_SEARCH = 6;

/**
 * Picks one accessory per association so no two share a slot (two for hands),
 * honouring each association's preference order. Tries every combination in
 * preference order and returns the first one that places all of them; if none
 * does, falls back to a greedy pass where an association with no free slot
 * gets null (drawn as a patch).
 */
export function assignSlots(
  preferences: readonly (readonly Accessory[])[],
): (Accessory | null)[] {
  if (preferences.length <= MAX_SEARCH) {
    const search = (i: number, taken: Set<Slot>, hands: number): Accessory[] | null => {
      if (i === preferences.length) return [];
      for (const option of preferences[i]) {
        if (!fits(option, taken, hands)) continue;
        const nextTaken = new Set(taken);
        if (option.slot !== "hand") nextTaken.add(option.slot);
        const rest = search(i + 1, nextTaken, hands + (option.slot === "hand" ? 1 : 0));
        if (rest) return [option, ...rest];
      }
      return null;
    };
    const full = search(0, new Set(), 0);
    if (full) return full;
  }
  const taken = new Set<Slot>();
  let hands = 0;
  return preferences.map((options) => {
    const choice = options.find((a) => fits(a, taken, hands)) ?? null;
    if (choice?.slot === "hand") hands++;
    else if (choice) taken.add(choice.slot);
    return choice;
  });
}

export function buildCreature(
  id: string,
  associations: readonly CreatureAssociation[],
): CreatureModel {
  const rand = seededRandom(fnv1a(id));
  const body = pick(BODIES, rand).id;
  const head = pick(HEADS, rand).id;
  const eyes = pick(EYES, rand).id;
  const mouth = pick(MOUTHS, rand).id;

  // Each association's options, rotated by a seeded offset so the id decides
  // which accessory a category prefers.
  const preferences = associations.map((assoc) => {
    const options = ACCESSORIES_BY_CATEGORY[assoc.category] ?? [];
    const offset = options.length > 0 ? Math.floor(rand() * options.length) : 0;
    return options.map((_, i) => options[(i + offset) % options.length]);
  });
  const choices = assignSlots(preferences);

  let hands = 0;
  let patches = 0;
  const accessories: PlacedAccessory[] = [];
  associations.forEach((assoc, i) => {
    const choice = choices[i];
    const base = { associationId: assoc.id, category: assoc.category, color: assoc.color };
    if (choice?.slot === "hand") {
      accessories.push({ ...base, id: choice.id, slot: "hand", side: HAND_SIDES[hands] });
      hands++;
    } else if (choice) {
      accessories.push({ ...base, id: choice.id, slot: choice.slot });
    } else if (patches < PATCH_POSITIONS.length) {
      accessories.push({ ...base, id: "patch", slot: "patch", patchIndex: patches });
      patches++;
    }
  });

  return {
    body,
    head,
    eyes,
    mouth,
    bodyColor: associations[0]?.color ?? DEFAULT_BODY_COLOR,
    headColor: associations[1]?.color ?? associations[0]?.color ?? DEFAULT_HEAD_COLOR,
    accessories,
  };
}

/** Accessible name for the creature drawing (requirement 8.5). */
export function creatureLabel(name: string, t: Translate): string {
  const trimmed = name.trim();
  return trimmed ? t("creature.drawingOf", { name: trimmed }) : t("creature.drawing");
}
