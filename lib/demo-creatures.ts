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
import { localizeDemoCreature } from "./i18n-data";
import { getAssociations, getDegree } from "./static-data";
import type { Association, ContentLocale, CreatureContribution, CreatureFormat } from "./types";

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

/** The pre-generated demo creatures in `locale` (Spanish: data/i18n/demo-creatures.es.json). */
export function demoCreatures(locale: ContentLocale = "en"): readonly DemoCreature[] {
  return locale === "en" ? DEMO_CREATURES : DEMO_CREATURES.map((c) => localizeDemoCreature(c, locale));
}

/**
 * Returns a demo creature in `locale`, never the same one twice in a row when
 * `previousId` is given.
 */
export function pickDemoCreature(previousId?: string, locale: ContentLocale = "en"): DemoCreature {
  const pool =
    DEMO_CREATURES.length > 1
      ? DEMO_CREATURES.filter((c) => c.id !== previousId)
      : DEMO_CREATURES;
  return localizeDemoCreature(pool[Math.floor(Math.random() * pool.length)], locale);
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

/** Spanish twists for the same category pairs (Phase 8, req 5.1, 9.8). */
export const TWIST_TABLE_ES: Readonly<Record<string, string>> = {
  "aerospace+journalism":
    "Cada vuelo de prueba se convierte en una misión contada en directo, con un diario de lanzamiento que cualquiera puede seguir.",
  "aerospace+open-source":
    "El software de vuelo y los datos de las pruebas se publican como código abierto, para que cualquiera pueda repetir y mejorar la misión.",
  "ai+journalism":
    "Los modelos ayudan a verificar y resumir la noticia, y la redacción revisa cada respuesta en público.",
  "debate+law":
    "La clase debate un dilema real dos veces, una como jurado y otra como tribunal, y se comparan los veredictos.",
  "ai+debate":
    "Un modelo defiende la postura contraria y el equipo tiene que rebatirlo ante el público en directo.",
  "entrepreneurship+finance":
    "Los equipos presentan una idea y defienden sus números ante un jurado que la valora como una inversión real.",
  "ai-business+entrepreneurship":
    "Cada equipo lanza un prototipo de IA en una semana y se lo vende a un compañero que hace de primer cliente.",
  "consulting+talks":
    "Un caso de consultoría se resuelve sobre el escenario y el público vota qué recomendación se queda.",
  "culture+international":
    "Estudiantes de intercambio y locales se cambian los papeles un día y organizan las tradiciones del otro como anfitriones.",
  "computing+open-source":
    "Un problema de competición se resuelve dos veces, una con reglas cerradas y otra con herramientas abiertas compartidas.",
};

/** Spanish words for the association categories, used in the Spanish templates. */
export const CATEGORY_ES: Readonly<Record<string, string>> = {
  aerospace: "aeroespacial",
  "open-source": "código abierto",
  ai: "IA",
  computing: "informática",
  debate: "debate",
  culture: "cultura",
  journalism: "periodismo",
  finance: "finanzas",
  consulting: "consultoría",
  international: "internacional",
  talks: "charlas",
  entrepreneurship: "emprendimiento",
  law: "derecho",
  "ai-business": "IA y empresa",
  intercultural: "interculturalidad",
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

/**
 * The twist for a pair: category table, or the generic fallback. Pass the
 * associations already in `locale` (lib/i18n-data.ts).
 */
export function buildTwist(a: Association, b: Association, locale: ContentLocale = "en"): string {
  const table = locale === "es" ? TWIST_TABLE_ES : TWIST_TABLE;
  const fromTable = table[categoryPairKey(a, b)];
  if (fromTable) return clip(fromTable, TWIST_MAX);
  const bringsA = lowerFirst(sentence(a.brings, a.description));
  const bringsB = lowerFirst(sentence(b.brings, b.description));
  return clip(
    locale === "es"
      ? `${a.name} aporta ${bringsA}; ${b.name} lo convierte en ${bringsB}.`
      : `${a.name} brings ${bringsA}; ${b.name} turns it into ${bringsB}.`,
    TWIST_MAX,
  );
}

export type DemoInput = {
  idea: string;
  degreeId: string;
  /** Exactly two association ids from data/associations.json. */
  associationIds: readonly string[];
  /** "Show another example": a different variant for the same input (default 0). */
  variant?: number;
  /** Language of the texts (Phase 8, req 9.8); English by default. */
  locale?: ContentLocale;
};

type Fields = Pick<DemoCreature, "title" | "summary" | "topic" | "contributions">;

type Templates = {
  topic: (x: TemplateVars) => string[];
  title: (x: TemplateVars) => string[];
  summary: (x: TemplateVars) => string[];
  role: (x: TemplateVars, assoc: Association, act: string) => string[];
};

type TemplateVars = {
  a: Association;
  b: Association;
  topicName: string;
  degreeName: string;
  lowA: string;
  lowB: string;
};

const TEMPLATES: Record<ContentLocale, Templates> = {
  en: {
    topic: ({ a, b, topicName }) => [
      `${topicName} seen through ${a.category} and ${b.category}`,
      `${topicName}: ${a.initials} and ${b.initials} join forces`,
      `Applying ${topicName.toLowerCase()} beyond the classroom`,
    ],
    title: ({ a, b, topicName }) => [
      `${a.initials} \u00d7 ${b.initials}: ${topicName} Lab`,
      `${topicName}, Stitched`,
      `The ${a.initials}/${b.initials} ${topicName} Project`,
    ],
    summary: ({ a, b, topicName, degreeName, lowA, lowB }) => [
      `${degreeName} students explore ${topicName.toLowerCase()} by mixing ${lowA} with ${lowB}, and every team leaves with one shared result.`,
      `A joint session on ${topicName.toLowerCase()} where ${a.name} and ${b.name} swap methods: ${lowA}, then ${lowB}.`,
      `Teams from ${degreeName} take one ${topicName.toLowerCase()} problem and attack it from two sides: ${lowA} and ${lowB}.`,
    ],
    role: ({ topicName }, x, act) => [
      sentence(x.brings, x.description),
      `Leads the part on ${lowerFirst(act)}, bringing what ${x.name} does best`,
      `${sentence(x.brings, x.description)}, applied to ${topicName.toLowerCase()}.`,
    ],
  },
  es: {
    topic: ({ a, b, topicName }) => [
      `${topicName}: una mirada desde ${CATEGORY_ES[a.category] ?? a.category} y ${CATEGORY_ES[b.category] ?? b.category}`,
      `${topicName}: ${a.initials} y ${b.initials} unen fuerzas`,
      `${topicName} más allá del aula`,
    ],
    title: ({ a, b, topicName }) => [
      `${a.initials} \u00d7 ${b.initials}: Laboratorio de ${topicName}`,
      `${topicName}, a puntadas`,
      `Proyecto ${a.initials}/${b.initials}: ${topicName}`,
    ],
    summary: ({ a, b, topicName, degreeName, lowA, lowB }) => [
      `Estudiantes de ${degreeName} exploran ${lowerFirst(topicName)} combinando ${lowA} con ${lowB}, y cada equipo termina con un resultado compartido.`,
      `Una sesión conjunta sobre ${lowerFirst(topicName)} en la que ${a.name} y ${b.name} intercambian métodos: ${lowA} y, después, ${lowB}.`,
      `Equipos de ${degreeName} abordan un problema de ${lowerFirst(topicName)} desde dos lados: ${lowA} y ${lowB}.`,
    ],
    role: ({ topicName }, x, act) => [
      sentence(x.brings, x.description),
      `Dirige la parte de ${lowerFirst(act)}, con lo que mejor sabe hacer ${x.name}`,
      `${sentence(x.brings, x.description)}, aplicado a ${lowerFirst(topicName)}.`,
    ],
  },
};

function buildFields(
  a: Association,
  b: Association,
  topics: readonly string[],
  degreeName: string,
  offset: number,
  seed: number,
  locale: ContentLocale,
): Fields {
  const v = (k: number) => (seed + offset + k) % VARIANTS;
  const topicName = topics[(seed >>> 3) % topics.length] ?? degreeName;
  const actA = a.activities?.[(seed >>> 5) % (a.activities?.length || 1)] ?? a.tagline;
  const actB = b.activities?.[(seed >>> 7) % (b.activities?.length || 1)] ?? b.tagline;
  const vars: TemplateVars = {
    a,
    b,
    topicName,
    degreeName,
    lowA: lowerFirst(sentence(actA, a.tagline)),
    lowB: lowerFirst(sentence(actB, b.tagline)),
  };
  const tpl = TEMPLATES[locale];
  const role = (x: Association, act: string) => clip(tpl.role(vars, x, act)[v(3)] + ".", ROLE_MAX);
  return {
    title: clip(tpl.title(vars)[v(1)], NAME_MAX),
    summary: clip(tpl.summary(vars)[v(2)], DESCRIPTION_MAX),
    topic: clip(tpl.topic(vars)[v(0)], PROPOSED_TOPIC_MAX),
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
 * Phase 8: written in `input.locale` (Spanish templates, association and
 * degree texts from lib/i18n-data.ts); `others` defaults to the demo
 * creatures in that language.
 */
export function buildDemoCreature(
  input: DemoInput,
  others?: readonly DemoCreature[],
): DemoCreature {
  const locale = input.locale ?? "en";
  const pool = others ?? demoCreatures(locale);
  const all = getAssociations({ locale });
  const byId = new Map(all.map((x) => [x.id, x]));
  const [idA, idB] = [...input.associationIds].sort();
  const a = byId.get(idA);
  const b = byId.get(idB);
  if (input.associationIds.length !== 2 || !a || !b || a.id === b.id) {
    throw new Error("A demo creature needs two different known associations");
  }
  const degree = getDegree(input.degreeId, locale);
  const degreeName = degree?.name ?? "Campus";
  const topics = degree?.courses.flatMap((c) => c.topics) ?? [];
  // The seed ignores the language, so both languages pick the same variant.
  const seed = hashString(
    `${input.idea}|${input.degreeId}|${idA}|${idB}${input.variant ? `|${input.variant}` : ""}`,
  );
  const key = categoryPairKey(a, b);
  const same = pool.filter((o) => {
    const [x, y] = o.associationIds.map((id) => byId.get(id));
    return x && y && o.associationIds.length === 2 && categoryPairKey(x, y) === key;
  });
  const free = (f: Fields) => !copiesIdea(input.idea, f) && !same.some((o) => clashesWith(f, o));

  let fields = buildFields(a, b, topics, degreeName, 0, seed, locale);
  for (let k = 0; k < VARIANTS && !free(fields); k++) {
    fields = buildFields(a, b, topics, degreeName, k + 1, seed, locale);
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
    twist: buildTwist(a, b, locale),
    fromYourIdea: clip(
      locale === "es"
        ? `Mantuvimos tu enfoque en "${ideaWords}" y le dimos un ángulo propio de esta pareja.`
        : `We kept your focus on "${ideaWords}" and gave it a pair-specific angle.`,
      FROM_IDEA_MAX,
    ),
  };
}
