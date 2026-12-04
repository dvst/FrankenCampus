// Shared element name for a creature drawing (Phase 7, req 7.3). The card in
// a list and the detail page use the same name so the drawing morphs between
// them. A name must be unique among the elements on screen at one time: each
// list shows a creature once, and the detail page shows one drawing.
export function creatureTransitionName(id: string): string {
  return `creature-${id}`;
}

// CSS class assigned to the shared morph (see app/globals.css).
export const CREATURE_MORPH_CLASS = "creature-morph";
