// SVG parts for the composed comic creatures (phase 6, requirement 8.1, 8.2).
// Pure data, no JSX: lib/creature.ts picks parts by id, and
// app/components/Creature.tsx turns the shapes into SVG elements.
//
// Every part lives in a 120 x 120 viewBox. The head is centred near (60, 48),
// the eyes sit on y = 46, the mouth on y = 62 and the body spans y = 72 to 112.
// Outlines default to 3 px ink (set once on the figure group); a shape only
// sets strokeWidth when it needs a thinner line or none.

/** How a shape is filled. "part" is the colour of the part that owns it: the
 * body colour for bodies, the head colour for heads, the association colour for
 * accessories. "body" is the body colour (used for the hand holding an item). */
export type FillRole = "part" | "body" | "ink" | "white" | "flame" | "none";
/** Stroke override. Omitted means the inherited ink outline. */
export type StrokeRole = "white" | "part";

type Paint = { fill: FillRole; stroke?: StrokeRole; strokeWidth?: number };

export type Shape =
  | ({ kind: "path"; d: string } & Paint)
  | ({ kind: "circle"; cx: number; cy: number; r: number } & Paint)
  | ({ kind: "ellipse"; cx: number; cy: number; rx: number; ry: number } & Paint)
  | ({ kind: "rect"; x: number; y: number; width: number; height: number; rx?: number } & Paint);

export const VIEWBOX = 120;

const path = (d: string, fill: FillRole, extra: Omit<Paint, "fill"> = {}): Shape => ({
  kind: "path",
  d,
  fill,
  ...extra,
});
const circle = (cx: number, cy: number, r: number, fill: FillRole, extra: Omit<Paint, "fill"> = {}): Shape => ({
  kind: "circle",
  cx,
  cy,
  r,
  fill,
  ...extra,
});
const ellipse = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: FillRole,
  extra: Omit<Paint, "fill"> = {},
): Shape => ({ kind: "ellipse", cx, cy, rx, ry, fill, ...extra });
const rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  fill: FillRole,
  extra: Omit<Paint, "fill"> & { rx?: number } = {},
): Shape => ({ kind: "rect", x, y, width, height, fill, ...extra });
/** Thin ink line (no fill). */
const line = (d: string, strokeWidth = 2): Shape => path(d, "none", { strokeWidth });

/** A body or head: the silhouette (also used as a clip path) plus details on top. */
export type Silhouetted = { id: string; silhouette: Shape; details: Shape[] };
/** Eyes and mouths are plain shape lists. */
export type Feature = { id: string; shapes: Shape[] };

export const BODIES: readonly Silhouetted[] = [
  {
    id: "blob",
    silhouette: path("M30 112 C30 86 42 72 60 72 C78 72 90 86 90 112 Z", "part"),
    details: [],
  },
  {
    id: "box",
    silhouette: rect(34, 72, 52, 40, "part", { rx: 8 }),
    // Stitched seam across the belly.
    details: [line("M42 104 L78 104 M46 100 L46 108 M54 100 L54 108 M62 100 L62 108 M70 100 L70 108")],
  },
  {
    id: "shoulders",
    silhouette: path("M22 112 L28 86 Q31 76 42 76 L78 76 Q89 76 92 86 L98 112 Z", "part"),
    details: [line("M60 80 L60 110 M56 86 L64 86 M56 94 L64 94 M56 102 L64 102")],
  },
  {
    id: "ghost",
    silhouette: path(
      "M32 112 L32 88 Q32 72 60 72 Q88 72 88 88 L88 112 L81 106 L74 112 L67 106 L60 112 L53 106 L46 112 L39 106 Z",
      "part",
    ),
    details: [],
  },
];

export const HEADS: readonly Silhouetted[] = [
  {
    id: "round",
    silhouette: circle(60, 48, 26, "part"),
    details: [path("M52 24 Q55 13 60 22 Q65 13 68 24", "none")],
  },
  {
    id: "square",
    silhouette: rect(34, 22, 52, 50, "part", { rx: 6 }),
    // Flat-top fringe, the classic stitched-monster haircut.
    details: [
      path("M34 32 L34 28 Q34 22 40 22 L80 22 Q86 22 86 28 L86 32 L78 28 L70 33 L62 28 L54 33 L46 28 L38 33 Z", "ink"),
    ],
  },
  {
    id: "egg",
    silhouette: ellipse(60, 46, 24, 28, "part"),
    // Scar with stitches on the temple.
    details: [line("M71 25 L81 35 M72 32 L77 27 M76 36 L81 31")],
  },
  {
    id: "pumpkin",
    silhouette: path(
      "M60 26 C80 24 88 36 88 50 C88 66 76 74 60 74 C44 74 32 66 32 50 C32 36 40 24 60 26 Z",
      "part",
    ),
    details: [line("M48 28 Q42 50 48 72 M72 28 Q78 50 72 72"), rect(56, 16, 8, 11, "ink", { rx: 2 })],
  },
];

export const EYES: readonly Feature[] = [
  {
    id: "dots",
    shapes: [
      circle(50, 46, 4.5, "ink"),
      circle(70, 46, 4.5, "ink"),
      circle(51.5, 44.5, 1.5, "white", { strokeWidth: 0 }),
      circle(71.5, 44.5, 1.5, "white", { strokeWidth: 0 }),
    ],
  },
  {
    id: "big",
    shapes: [
      circle(50, 46, 8, "white"),
      circle(70, 46, 8, "white"),
      circle(52, 47, 3.5, "ink"),
      circle(72, 47, 3.5, "ink"),
    ],
  },
  {
    id: "cyclops",
    shapes: [
      circle(60, 46, 10, "white"),
      circle(60, 47, 4.5, "ink"),
      circle(62, 44, 1.5, "white", { strokeWidth: 0 }),
    ],
  },
  {
    id: "sleepy",
    shapes: [
      path("M42 44 A8 8 0 0 0 58 44 Z", "white"),
      path("M62 44 A8 8 0 0 0 78 44 Z", "white"),
      circle(50, 47.5, 3, "ink"),
      circle(70, 47.5, 3, "ink"),
    ],
  },
  {
    id: "mismatched",
    shapes: [
      circle(49, 46, 9, "white"),
      circle(71, 47, 5, "white"),
      circle(50, 47, 3.5, "ink"),
      circle(72, 48, 2, "ink"),
    ],
  },
];

export const MOUTHS: readonly Feature[] = [
  { id: "grin", shapes: [path("M47 59 Q60 71 73 59", "none")] },
  {
    id: "fangs",
    shapes: [
      path("M46 59 L74 59 Q60 73 46 59 Z", "ink"),
      path("M51 59 L54 65 L57 59 Z", "white", { strokeWidth: 1.5 }),
      path("M63 59 L66 65 L69 59 Z", "white", { strokeWidth: 1.5 }),
    ],
  },
  {
    id: "stitched",
    shapes: [path("M46 62 L74 62", "none"), line("M50 58 L50 66 M56 58 L56 66 M62 58 L62 66 M68 58 L68 66")],
  },
  { id: "oh", shapes: [ellipse(60, 62, 5, 6, "ink")] },
  { id: "zigzag", shapes: [path("M46 60 L51 65 L56 60 L61 65 L66 60 L71 65", "none")] },
];

/** Where an accessory sits. Each slot holds one accessory, except "hand",
 * which holds two (right hand first, then the left one, mirrored). Draw order
 * is in SLOT_ORDER below. */
export type Slot = "back" | "chest" | "neck" | "ears" | "face" | "top" | "bubble" | "hand";

export type Accessory = {
  id: string;
  slot: Slot;
  shapes: Shape[];
  /** Clip the shapes to the body silhouette (clothes that follow the body). */
  clipToBody?: boolean;
};

/** Back to front. "body" and "head" mark where those parts go. */
export const LAYERS = [
  "back",
  "body",
  "chest",
  "head",
  "eyes",
  "mouth",
  "neck",
  "ears",
  "face",
  "top",
  "hand",
  "bubble",
] as const;

// Hand items are drawn for the right hand; the left hand is the mirror image.
const hand = (cx: number, cy: number): Shape => circle(cx, cy, 5, "body");

const A = {
  // Aerospace
  rocket: {
    id: "rocket",
    slot: "hand",
    shapes: [
      path("M101 97 L104 107 L107 97 Z", "flame", { strokeWidth: 2 }),
      path("M100 90 L94 99 L100 97 Z", "part", { strokeWidth: 2 }),
      path("M108 90 L114 99 L108 97 Z", "part", { strokeWidth: 2 }),
      path("M104 62 C111 70 111 86 108 97 L100 97 C97 86 97 70 104 62 Z", "part"),
      circle(104, 78, 3.5, "white", { strokeWidth: 2 }),
      hand(98, 90),
    ],
  },
  helmet: {
    id: "helmet",
    slot: "top",
    shapes: [
      path("M36 31 C36 7 84 7 84 31 Z", "part"),
      rect(32, 28, 56, 7, "white", { rx: 3.5 }),
      line("M60 9 L60 3"),
      circle(60, 3.5, 3, "flame", { strokeWidth: 2 }),
    ],
  },
  // Open source
  terminal: {
    id: "terminal",
    slot: "hand",
    shapes: [
      rect(90, 76, 24, 18, "part", { rx: 2 }),
      rect(93, 79, 18, 12, "ink", { strokeWidth: 0 }),
      path("M96 82 L100 85 L96 88 M102 88 L107 88", "none", { stroke: "white", strokeWidth: 1.5 }),
      rect(87, 94, 30, 4, "part", { rx: 2, strokeWidth: 2 }),
      hand(92, 98),
    ],
  },
  beanie: {
    id: "beanie",
    slot: "top",
    shapes: [
      line("M60 14 L60 6", 3),
      path("M60 6 Q50 0 44 5 Q50 10 60 6 Z", "white", { strokeWidth: 2 }),
      path("M60 6 Q70 12 76 7 Q70 2 60 6 Z", "white", { strokeWidth: 2 }),
      path("M37 31 C37 10 83 10 83 31 Z", "part"),
      line("M48 15 Q50 22 49 30 M72 15 Q70 22 71 30"),
    ],
  },
  // AI
  visor: {
    id: "visor",
    slot: "face",
    shapes: [
      rect(35, 37, 50, 17, "part", { rx: 8.5 }),
      rect(41, 41, 12, 3, "white", { rx: 1.5, strokeWidth: 0 }),
      circle(51, 46, 2.5, "white", { strokeWidth: 0 }),
      circle(69, 46, 2.5, "white", { strokeWidth: 0 }),
    ],
  },
  antenna: {
    id: "antenna",
    slot: "top",
    shapes: [line("M50 26 L42 9 M70 26 L78 9", 3), circle(42, 8, 5, "part"), circle(78, 8, 5, "part")],
  },
  // Computing
  bolts: {
    id: "bolts",
    slot: "neck",
    shapes: [
      rect(30, 71, 12, 6, "part", { rx: 1, strokeWidth: 2 }),
      rect(25, 68, 6, 12, "part", { rx: 1, strokeWidth: 2 }),
      rect(78, 71, 12, 6, "part", { rx: 1, strokeWidth: 2 }),
      rect(89, 68, 6, 12, "part", { rx: 1, strokeWidth: 2 }),
    ],
  },
  circuit: {
    id: "circuit",
    slot: "chest",
    shapes: [
      rect(47, 84, 26, 18, "part", { rx: 3 }),
      line("M51 89 L57 89 L57 97 M63 87 L63 98 L69 98"),
      circle(51, 89, 1.5, "ink", { strokeWidth: 0 }),
      circle(69, 98, 1.5, "ink", { strokeWidth: 0 }),
    ],
  },
  // Debate
  microphone: {
    id: "microphone",
    slot: "hand",
    shapes: [
      path("M99 80 L105 80 L103 98 L101 98 Z", "ink", { strokeWidth: 2 }),
      circle(102, 74, 7, "part"),
      line("M97 72 L107 72 M97 76 L107 76", 1.5),
      hand(100, 90),
    ],
  },
  speechBubble: {
    id: "speech-bubble",
    slot: "bubble",
    shapes: [
      path(
        "M88 4 L114 4 Q118 4 118 8 L118 24 Q118 28 114 28 L100 28 L92 35 L94 28 L88 28 Q84 28 84 24 L84 8 Q84 4 88 4 Z",
        "white",
      ),
      rect(95, 8, 3.5, 11, "part", { rx: 1.5, strokeWidth: 1.5 }),
      circle(96.75, 23, 1.8, "part", { strokeWidth: 1.5 }),
      rect(104, 8, 3.5, 11, "part", { rx: 1.5, strokeWidth: 1.5 }),
      circle(105.75, 23, 1.8, "part", { strokeWidth: 1.5 }),
    ],
  },
  // Culture
  flower: {
    id: "flower",
    slot: "top",
    shapes: [
      circle(76, 14, 5, "part", { strokeWidth: 2 }),
      circle(84, 19, 5, "part", { strokeWidth: 2 }),
      circle(82, 28, 5, "part", { strokeWidth: 2 }),
      circle(72, 29, 5, "part", { strokeWidth: 2 }),
      circle(69, 20, 5, "part", { strokeWidth: 2 }),
      circle(77, 22, 4.5, "flame", { strokeWidth: 2 }),
    ],
  },
  maracas: {
    id: "maracas",
    slot: "hand",
    shapes: [
      rect(100, 80, 4, 16, "ink", { rx: 2, strokeWidth: 0 }),
      ellipse(102, 73, 7, 9, "part"),
      line("M96 71 Q102 75 108 71"),
      hand(102, 92),
    ],
  },
  // Journalism
  newspaper: {
    id: "newspaper",
    slot: "hand",
    shapes: [
      rect(89, 70, 25, 30, "white", { rx: 1 }),
      rect(92, 73, 19, 6, "part", { strokeWidth: 1.5 }),
      rect(92, 83, 8, 2, "ink", { strokeWidth: 0 }),
      rect(92, 88, 8, 2, "ink", { strokeWidth: 0 }),
      rect(92, 93, 8, 2, "ink", { strokeWidth: 0 }),
      rect(103, 83, 8, 12, "part", { strokeWidth: 1.5 }),
      hand(91, 96),
    ],
  },
  fedora: {
    id: "fedora",
    slot: "top",
    shapes: [
      path("M40 29 L44 10 Q60 4 76 10 L80 29 Z", "part"),
      rect(41, 21, 38, 5, "ink", { strokeWidth: 0 }),
      rect(64, 11, 11, 8, "white", { strokeWidth: 1.5 }),
      line("M66 15 L73 15", 1.5),
      path("M26 30 Q60 21 94 30 Q60 38 26 30 Z", "part"),
    ],
  },
  // Finance
  tie: {
    id: "tie",
    slot: "chest",
    shapes: [
      path("M57 80 L63 80 L67 100 L60 107 L53 100 Z", "part", { strokeWidth: 2.5 }),
      path("M54 73 L66 73 L63 80 L57 80 Z", "part", { strokeWidth: 2.5 }),
    ],
  },
  coin: {
    id: "coin",
    slot: "hand",
    shapes: [
      circle(102, 82, 10, "part"),
      circle(102, 82, 6, "none", { strokeWidth: 2 }),
      line("M102 78 L102 86"),
      hand(96, 92),
    ],
  },
  // Consulting
  witchHat: {
    id: "witch-hat",
    slot: "top",
    shapes: [
      path("M42 30 L56 7 Q62 0 73 4 Q64 8 76 30 Z", "part"),
      rect(43, 23, 33, 5, "ink", { strokeWidth: 0 }),
      ellipse(60, 30, 32, 6, "part"),
    ],
  },
  crystalBall: {
    id: "crystal-ball",
    slot: "hand",
    shapes: [
      path("M94 92 L110 92 L106 99 L98 99 Z", "ink", { strokeWidth: 2 }),
      circle(102, 81, 10, "part"),
      path("M96 78 Q97 73 102 72", "none", { stroke: "white", strokeWidth: 2 }),
      hand(95, 96),
    ],
  },
  // International
  globe: {
    id: "globe",
    slot: "hand",
    shapes: [
      circle(102, 82, 10, "part"),
      ellipse(102, 82, 4, 10, "none", { strokeWidth: 2 }),
      line("M92 82 L112 82"),
      hand(95, 92),
    ],
  },
  scarf: {
    id: "scarf",
    slot: "chest",
    shapes: [
      path("M64 76 L76 98 L68 101 L58 78 Z", "part", { strokeWidth: 2.5 }),
      rect(38, 70, 44, 9, "part", { rx: 4.5, strokeWidth: 2.5 }),
      line("M48 70 L48 79 M58 70 L58 79 M68 70 L68 79", 1.5),
    ],
  },
  // Talks
  headset: {
    id: "headset",
    slot: "face",
    shapes: [
      path("M34 52 Q36 64 50 65", "none", { strokeWidth: 2.5 }),
      circle(34, 48, 5.5, "part"),
      ellipse(52, 65, 4, 3, "part", { strokeWidth: 2 }),
    ],
  },
  lightbulb: {
    id: "lightbulb",
    slot: "bubble",
    shapes: [
      line("M102 1 L102 3 M90 8 L92 9 M114 8 L112 9", 2),
      rect(98, 23, 8, 6, "white", { rx: 1, strokeWidth: 2 }),
      circle(102, 15, 9, "part"),
      path("M98 13 Q99 9 102 9", "none", { stroke: "white", strokeWidth: 1.5 }),
    ],
  },
  // Entrepreneurship
  briefcase: {
    id: "briefcase",
    slot: "hand",
    shapes: [
      path("M97 88 L97 83 L107 83 L107 88", "none", { strokeWidth: 2.5 }),
      rect(90, 88, 24, 17, "part", { rx: 3 }),
      rect(100, 93, 4, 4, "ink", { strokeWidth: 0 }),
      hand(102, 84),
    ],
  },
  chart: {
    id: "chart",
    slot: "chest",
    shapes: [
      rect(46, 84, 28, 20, "white", { rx: 3, strokeWidth: 2.5 }),
      rect(50, 96, 5, 5, "part", { strokeWidth: 1.5 }),
      rect(57.5, 92, 5, 9, "part", { strokeWidth: 1.5 }),
      rect(65, 88, 5, 13, "part", { strokeWidth: 1.5 }),
    ],
  },
  // Law
  toga: {
    id: "toga",
    slot: "chest",
    clipToBody: true,
    shapes: [
      path("M30 116 L36 98 Q48 80 80 72 L96 86 Q66 94 58 116 Z", "part"),
      line("M46 108 Q56 92 82 82"),
    ],
  },
  gavel: {
    id: "gavel",
    slot: "hand",
    shapes: [
      rect(100, 77, 4, 20, "flame", { rx: 1.5, strokeWidth: 2 }),
      rect(91, 68, 22, 10, "part", { rx: 2 }),
      hand(102, 92),
    ],
  },
  // AI business
  cape: {
    id: "cape",
    slot: "back",
    shapes: [
      path("M34 80 L18 114 L102 114 L86 80 Z", "part"),
      path("M36 82 L24 52 L48 70 Z", "part"),
      path("M84 82 L96 52 L72 70 Z", "part"),
    ],
  },
  chip: {
    id: "chip",
    slot: "chest",
    shapes: [
      line("M50 90 L45 90 M50 96 L45 96 M50 102 L45 102 M70 90 L75 90 M70 96 L75 96 M70 102 L75 102"),
      rect(50, 86, 20, 20, "part", { rx: 2 }),
      rect(55, 91, 10, 10, "ink", { strokeWidth: 0 }),
    ],
  },
  // Intercultural
  helloBubbles: {
    id: "hello-bubbles",
    slot: "bubble",
    shapes: [
      ellipse(97, 13, 12, 8, "white"),
      ellipse(107, 26, 10, 7, "part"),
      line("M92 13 L102 13 M102 26 L112 26", 2),
    ],
  },
  headphones: {
    id: "headphones",
    slot: "ears",
    shapes: [
      path("M31 40 Q31 15 60 15 Q89 15 89 40", "none", { strokeWidth: 4 }),
      rect(25, 38, 11, 19, "part", { rx: 4 }),
      rect(84, 38, 11, 19, "part", { rx: 4 }),
    ],
  },
} satisfies Record<string, Accessory>;

/** One or two accessories per association category in data/associations.json. */
export const ACCESSORIES_BY_CATEGORY: Readonly<Record<string, readonly Accessory[]>> = {
  aerospace: [A.rocket, A.helmet],
  "open-source": [A.terminal, A.beanie],
  ai: [A.visor, A.antenna],
  computing: [A.bolts, A.circuit],
  debate: [A.microphone, A.speechBubble],
  culture: [A.flower, A.maracas],
  journalism: [A.newspaper, A.fedora],
  finance: [A.tie, A.coin],
  consulting: [A.witchHat, A.crystalBall],
  international: [A.globe, A.scarf],
  talks: [A.headset, A.lightbulb],
  entrepreneurship: [A.briefcase, A.chart],
  law: [A.toga, A.gavel],
  "ai-business": [A.cape, A.chip],
  intercultural: [A.helloBubbles, A.headphones],
};

/** Used when a category is unknown or all its slots are taken: a stitched
 * patch on the body in the association colour, one position per patch. */
export const PATCH_POSITIONS: readonly { x: number; y: number }[] = [
  { x: 42, y: 86 },
  { x: 66, y: 92 },
  { x: 50, y: 98 },
];

export function patchShapes(x: number, y: number): Shape[] {
  return [
    rect(x, y, 11, 11, "part", { rx: 1.5, strokeWidth: 2 }),
    line(`M${x + 2} ${y - 1.5} L${x + 2} ${y + 1.5} M${x + 9} ${y + 9.5} L${x + 9} ${y + 12.5}`, 1.5),
  ];
}

export function accessoryById(id: string): Accessory | undefined {
  for (const list of Object.values(ACCESSORIES_BY_CATEGORY)) {
    const found = list.find((a) => a.id === id);
    if (found) return found;
  }
  return undefined;
}
