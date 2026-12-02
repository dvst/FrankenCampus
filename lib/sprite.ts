// Deterministic pixel sprite generated from a creature id. Pure functions only.

export const GRID = 12;
const HALF = GRID / 2;

// Cell values: 0 empty, 1 outline, 2 body, 3 eye, 4 extra (horns, antennae, stitches).
export type Cell = 0 | 1 | 2 | 3 | 4;
export type Grid = Cell[][];

export const HALLOWEEN_EMOJIS = ["🎃", "👻", "🦇", "🕷️", "💀", "🕸️", "🧟", "🧛"] as const;

// Bright colours that stay readable on a near-black background.
export const PALETTE = [
  "#7CFC00",
  "#FF8C1A",
  "#B46BFF",
  "#4FD8EB",
  "#FF5C8A",
  "#FFD93D",
  "#5CFFB1",
  "#8AA4FF",
] as const;
export const OUTLINE_COLOR = "#0b0b10";
export const EYE_COLOR = "#ffffff";
export const DEFAULT_BODY_COLOR = PALETTE[0];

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

export function colorForAssociation(associationId: string): string {
  return PALETTE[fnv1a(associationId) % PALETTE.length];
}

export function pickEmojis(id: string): string[] {
  const rand = seededRandom(fnv1a(`emoji:${id}`));
  const first = Math.floor(rand() * HALLOWEEN_EMOJIS.length);
  const out: string[] = [HALLOWEEN_EMOJIS[first]];
  if (rand() < 0.5) {
    const second =
      (first + 1 + Math.floor(rand() * (HALLOWEEN_EMOJIS.length - 1))) %
      HALLOWEEN_EMOJIS.length;
    out.push(HALLOWEEN_EMOJIS[second]);
  }
  return out;
}

const EYE_ROW = 5;
const EYE_COL = 3; // left eye; the mirror gives col 8

export function buildGrid(id: string): Grid {
  const rand = seededRandom(fnv1a(`grid:${id}`));
  // Left half only (columns 0..HALF-1), mirrored afterwards.
  const left: Cell[][] = Array.from({ length: GRID }, () =>
    Array<Cell>(HALF).fill(0),
  );

  // Body: rows 3..10, a blob that is always connected through the centre column.
  for (let y = 3; y <= 10; y++) {
    const width = 2 + Math.floor(rand() * 3); // 2..4 cells from the centre
    const edge = y === 3 || y === 10 ? 1 : 0;
    const w = Math.max(2, width - edge);
    for (let x = HALF - w; x < HALF; x++) left[y][x] = 2;
  }
  // Guarantee a solid middle band so the eyes always sit on the body.
  for (let y = 4; y <= 8; y++) left[y][HALF - 1] = 2;
  for (let y = 4; y <= 8; y++) left[y][HALF - 2] = 2;

  // Extras chosen by seed.
  const extra = Math.floor(rand() * 4);
  if (extra === 0) {
    // horns
    left[2][HALF - 3] = 4;
    left[1][HALF - 3] = 4;
  } else if (extra === 1) {
    // antennae
    left[2][HALF - 2] = 4;
    left[1][HALF - 2] = 4;
    left[0][HALF - 3] = 4;
  } else if (extra === 2) {
    // stitches across the lower body
    for (let x = HALF - 2; x < HALF; x++) left[8][x] = 4;
  } // extra === 3: plain

  // Eyes at fixed position.
  left[EYE_ROW][EYE_COL] = 3;

  // Outline: empty cells touching a filled cell (orthogonal), including the mirror seam.
  const full: Grid = left.map((row) => [...row, ...[...row].reverse()] as Cell[]);
  const outlined: Grid = full.map((row) => [...row]);
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (full[y][x] !== 0) continue;
      const neighbours: Cell[] = [
        y > 0 ? full[y - 1][x] : 0,
        y < GRID - 1 ? full[y + 1][x] : 0,
        x > 0 ? full[y][x - 1] : 0,
        x < GRID - 1 ? full[y][x + 1] : 0,
      ];
      if (neighbours.some((c) => c !== 0 && c !== 1)) outlined[y][x] = 1;
    }
  }
  return outlined;
}

export type Sprite = {
  grid: Grid;
  colors: string[]; // body colours, one per association (at least one)
  emojis: string[];
};

export function buildSprite(id: string, associationIds: readonly string[]): Sprite {
  const colors = associationIds.map(colorForAssociation);
  return {
    grid: buildGrid(id),
    colors: colors.length > 0 ? colors : [DEFAULT_BODY_COLOR],
    emojis: pickEmojis(id),
  };
}

// Colour for a cell, or null when empty. Body cells alternate colours by row band.
export function cellColor(
  cell: Cell,
  y: number,
  colors: readonly string[],
): string | null {
  switch (cell) {
    case 0:
      return null;
    case 1:
      return OUTLINE_COLOR;
    case 3:
      return EYE_COLOR;
    case 4:
      return colors[colors.length - 1];
    default:
      return colors[Math.floor((y * colors.length) / GRID) % colors.length];
  }
}
