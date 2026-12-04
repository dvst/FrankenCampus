// Relative import so Vitest (no path aliases configured) can load this module.
import demoCreaturesJson from "../data/demo-creatures.json";
import {
  DESCRIPTION_MAX,
  FROM_IDEA_MAX,
  NAME_MAX,
  PROPOSED_TOPIC_MAX,
  ROLE_MAX,
  TWIST_MAX,
} from "./lab";
import { tooLiteral } from "./lab-schema";
import { getAssociations, getDegree } from "./static-data";
import type { Association, CreatureContribution, CreatureFormat } from "./types";

// Pre-generated example creatures for demo mode (requirement 6.6), from
// data/demo-creatures.json. Fictional association ids only, from
// data/associations.json. Showing one never calls Amazon Bedrock and never
// writes to the database. Phase 7: each one is a pair with a topic, a
// description and one contribution per association.

export type DemoCreature = {
  id: string;
  title: string;
  /** Same text as `description`; kept for the lab form. */
  summary: string;
  description: string;
  format: CreatureFormat;
  topic: string;
  associationIds: string[];
  contributions: CreatureContribution[];
  /** Phase 7 (req 3.6): only on creatures built by `buildDemoCreature`. */
  twist?: string;
  fromYourIdea?: string;
};

export const DEMO_CREATURES: readonly DemoCreature[] =
  demoCreaturesJson as DemoCreature[];

/** Returns a demo creature, never the same one twice in a row when `previousId` is given. */
export function pickDemoCreature(previousId?: string): DemoCreature {
  const pool =
    DEMO_CREATURES.length > 1
      ? DEMO_CREATURES.filter((c) => c.id !== previousId)
      : DEMO_CREATURES;
  return pool[Math.floor(Math.random() * pool.length)];
}

// ---------------------------------------------------------------------------
// Demo vault builder (Phase 7, req 3.6 and 3.8). No model is called.
// ---------------------------------------------------------------------------

/** Twist per pair of categories (key: the two categories, sorted, joined by "+"). */
export const TWIST_TABLE: Readonly<Record<string, string>> = {
  "aerospace+journalism":
    "Every test flight becomes a live-reported mission, with a launch log anyone can follow.",
  "aerospace+open-source":
    "The flight software and test data are published as open code, so anyone can replay and improve the mission.",
  "ai+journalism":
    "Models help fact-check and summarise the story, and the newsroom audits every answer in public.",
  "debate+law":
    "The class argues a real dilemma twice, once as a jury and once as a court, and the verdicts are compared.",
  "ai+debate":
    "A model plays the opposing side, and the team must out-argue it in front of a live audience.",
  "entrepreneurship+finance":
    "Teams pitch an idea and defend its numbers to a panel that prices it like a real investment.",
  "ai-business+entrepreneurship":
    "Each team ships a one-week AI prototype and sells it to a classmate acting as the first customer.",
  "consulting+talks":
    "A consulting case is solved on stage, and the audience votes on which recommendation to keep.",
  "culture+international":
    "Exchange and local students swap roles for a day and run each other's traditions as hosts.",
  "computing+open-source":
    "A competition problem is solved twice, once with closed rules and once with shared open tools.",
};

const VARIANTS = 3;

/** FNV-1a 32-bit hash; deterministic across runs and platforms. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Lowercase, strip accents and punctuation, collapse spaces. */
export function normaliseText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function categoryPairKey(a: Association, b: Association): string {
  return [a.category, b.category].sort().join("+");
}

function clip(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).trimEnd()}\u2026`;
}

function sentence(text: string | undefined, fallback: string): string {
  const t = (text ?? "").trim().replace(/[.\s]+$/, "");
  return t || fallback;
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** The twist for a pair: category table, or the generic fallback. */
export function buildTwist(a: Association, b: Association): string {
  const fromTable = TWIST_TABLE[categoryPairKey(a, b)];
  if (fromTable) return clip(fromTable, TWIST_MAX);
  const bringsA = lowerFirst(sentence(a.brings, a.description));
  const bringsB = lowerFirst(sentence(b.brings, b.description));
  return clip(`${a.name} brings ${bringsA}; ${b.name} turns it into ${bringsB}.`, TWIST_MAX);
}

export type DemoInput = {
  idea: string;
  degreeId: string;
  /** Exactly two association ids from data/associations.json. */
  associationIds: readonly string[];
  /** "Show another example": a different variant for the same input (default 0). */
  variant?: number;
};

type Fields = Pick<DemoCreature, "title" | "summary" | "topic" | "contributions">;

function buildFields(
  input: DemoInput,
  a: Association,
  b: Association,
  topics: readonly string[],
  degreeName: string,
  offset: number,
  seed: number,
): Fields {
  const v = (k: number) => (seed + offset + k) % VARIANTS;
  const topicName = topics[(seed >>> 3) % topics.length] ?? degreeName;
  const actA = a.activities?.[(seed >>> 5) % (a.activities?.length || 1)] ?? a.tagline;
  const actB = b.activities?.[(seed >>> 7) % (b.activities?.length || 1)] ?? b.tagline;
  const lowA = lowerFirst(sentence(actA, a.tagline));
  const lowB = lowerFirst(sentence(actB, b.tagline));

  const topic = clip(
    [
      `${topicName} seen through ${a.category} and ${b.category}`,
      `${topicName}: ${a.initials} and ${b.initials} join forces`,
      `Applying ${topicName.toLowerCase()} beyond the classroom`,
    ][v(0)],
    PROPOSED_TOPIC_MAX,
  );
  const title = clip(
    [
      `${a.initials} \u00d7 ${b.initials}: ${topicName} Lab`,
      `${topicName}, Stitched`,
      `The ${a.initials}/${b.initials} ${topicName} Project`,
    ][v(1)],
    NAME_MAX,
  );
  const summary = clip(
    [
      `${degreeName} students explore ${topicName.toLowerCase()} by mixing ${lowA} with ${lowB}, and every team leaves with one shared result.`,
      `A joint session on ${topicName.toLowerCase()} where ${a.name} and ${b.name} swap methods: ${lowA}, then ${lowB}.`,
      `Teams from ${degreeName} take one ${topicName.toLowerCase()} problem and attack it from two sides: ${lowA} and ${lowB}.`,
    ][v(2)],
    DESCRIPTION_MAX,
  );
  const role = (x: Association, act: string) =>
    clip(
      [
        sentence(x.brings, x.description),
        `Leads the part on ${lowerFirst(act)}, bringing what ${x.name} does best`,
        `${sentence(x.brings, x.description)}, applied to ${topicName.toLowerCase()}.`,
      ][v(3)] + ".",
      ROLE_MAX,
    );
  return {
    title,
    summary,
    topic,
    contributions: [
      { associationId: a.id, role: role(a, actA) },
      { associationId: b.id, role: role(b, actB) },
    ],
  };
}

function fieldTexts(f: Fields): string[] {
  return [f.title, f.summary, f.topic, ...f.contributions.map((c) => c.role)].map(
    normaliseText,
  );
}

/** True when a field copies the student's idea (same overlap test as model output). */
function copiesIdea(idea: string, f: Fields): boolean {
  return (
    tooLiteral(idea, `${f.title} ${f.summary}`) ||
    tooLiteral(idea, f.topic) ||
    f.contributions.some((c) => tooLiteral(idea, c.role))
  );
}

/** True when any field equals the same field of another creature (normalised). */
function clashesWith(f: Fields, other: Fields): boolean {
  const mine = fieldTexts(f);
  const theirs = new Set(fieldTexts(other));
  return mine.some((t) => t !== "" && theirs.has(t));
}

/**
 * Builds a demo creature without a model (req 3.6, 3.8). Template variants are
 * chosen by a hash of idea + degree + pair, then rotated while the result copies
 * the idea or equals another demo creature with the same category pair. When
 * every variant clashes, a degree topic is appended to the title.
 */
export function buildDemoCreature(
  input: DemoInput,
  others: readonly DemoCreature[] = DEMO_CREATURES,
): DemoCreature {
  const all = getAssociations();
  const byId = new Map(all.map((x) => [x.id, x]));
  const [idA, idB] = [...input.associationIds].sort();
  const a = byId.get(idA);
  const b = byId.get(idB);
  if (input.associationIds.length !== 2 || !a || !b || a.id === b.id) {
    throw new Error("A demo creature needs two different known associations");
  }
  const degree = getDegree(input.degreeId);
  const degreeName = degree?.name ?? "Campus";
  const topics = degree?.courses.flatMap((c) => c.topics) ?? [];
  const seed = hashString(
    `${input.idea}|${input.degreeId}|${idA}|${idB}${input.variant ? `|${input.variant}` : ""}`,
  );
  const key = categoryPairKey(a, b);
  const same = others.filter((o) => {
    const [x, y] = o.associationIds.map((id) => byId.get(id));
    return x && y && o.associationIds.length === 2 && categoryPairKey(x, y) === key;
  });
  const free = (f: Fields) => !copiesIdea(input.idea, f) && !same.some((o) => clashesWith(f, o));

  let fields = buildFields(input, a, b, topics, degreeName, 0, seed);
  for (let k = 0; k < VARIANTS && !free(fields); k++) {
    fields = buildFields(input, a, b, topics, degreeName, k + 1, seed);
  }
  if (!free(fields)) {
    // Last resort: a degree topic in the title (req 3.8).
    const suffix = topics[(seed + same.length) % Math.max(topics.length, 1)] ?? degreeName;
    fields = { ...fields, title: clip(`${fields.title} (${suffix})`, NAME_MAX) };
  }
  const ideaWords = input.idea.trim().split(/\s+/).slice(0, 8).join(" ");
  return {
    id: `demo-built-${seed.toString(16)}`,
    ...fields,
    description: fields.summary,
    format: (["workshop", "hackathon", "mock-trial", "talk"] as const)[seed % 4],
    associationIds: [idA, idB],
    twist: buildTwist(a, b),
    fromYourIdea: clip(
      `We kept your focus on "${ideaWords}" and gave it a pair-specific angle.`,
      FROM_IDEA_MAX,
    ),
  };
}
