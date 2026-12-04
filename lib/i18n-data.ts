// Content in the visitor's language (Phase 8, requirement 5.1, 5.3).
//
// - Associations: data/associations.json is English; data/i18n/associations.es.json
//   holds the Spanish tagline, description, about, activities, members and
//   brings. Names, initials, colours and categories are the same in both.
// - Degrees: the Spanish name is `name_es` in data/degrees-meta.json; the
//   campus, course names and topics are in data/i18n/degrees.es.json (topics
//   in the same order as data/degrees.json).
// - Creatures: the base columns hold the language the creature was written in
//   (`source_locale`); `creatures.i18n` holds the other language under its
//   locale key. Seed creatures are English with Spanish from
//   data/i18n/creatures.es.json; lab creatures are in the language of the lab.
//
// Every helper falls back to the original text field by field, so a missing
// or partial translation never empties a page.
//
// Pure module with relative imports (Vitest has no path aliases), safe for
// Client Components.
import associationsEs from "../data/i18n/associations.es.json";
import degreesEs from "../data/i18n/degrees.es.json";
import degreesMetaJson from "../data/degrees-meta.json";
import demoCreaturesEs from "../data/i18n/demo-creatures.es.json";
import type {
  Association,
  ContentLocale,
  Creature,
  CreatureContribution,
  CreatureI18n,
  CreatureTranslation,
  Degree,
} from "./types";

export const CONTENT_LOCALES: readonly ContentLocale[] = ["en", "es"];

/** Spanish association fields (the shape of data/i18n/associations.es.json). */
export type AssociationTranslation = Pick<
  Association,
  "tagline" | "description" | "about" | "activities" | "members" | "brings"
>;

/** Spanish degree fields (the shape of data/i18n/degrees.es.json). */
export type DegreeTranslation = {
  campus: string;
  courses: Record<string, { name: string; topics: string[] }>;
};

export const ASSOCIATIONS_ES: Readonly<Record<string, Partial<AssociationTranslation>>> =
  associationsEs;
export const DEGREES_ES: Readonly<Record<string, Partial<DegreeTranslation>>> = degreesEs;
const DEGREE_NAMES_ES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(degreesMetaJson as Record<string, { name_es?: string }>).map(([id, m]) => [
    id,
    m.name_es ?? "",
  ]),
);
export const DEMO_CREATURES_ES: Readonly<Record<string, Partial<CreatureTranslation>>> =
  demoCreaturesEs;

/** The other language: what a creature written in `locale` is translated into. */
export function otherLocale(locale: ContentLocale): ContentLocale {
  return locale === "es" ? "en" : "es";
}

/** Any value read from the database or a request as a content locale (default English). */
export function parseContentLocale(value: unknown): ContentLocale {
  return value === "es" ? "es" : "en";
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function pickText(translated: unknown, original: string): string {
  return nonEmpty(translated) ? translated : original;
}

function pickList(translated: unknown, original: string[]): string[] {
  return Array.isArray(translated) &&
    translated.length === original.length &&
    translated.every(nonEmpty)
    ? [...(translated as string[])]
    : [...original];
}

/** The association in `locale`. Name, initials, colour and category never change. */
export function localizeAssociation<A extends Association>(a: A, locale: ContentLocale): A {
  if (locale !== "es") return a;
  const es = Object.hasOwn(ASSOCIATIONS_ES, a.id) ? ASSOCIATIONS_ES[a.id] : undefined;
  if (!es) return a;
  return {
    ...a,
    tagline: pickText(es.tagline, a.tagline),
    description: pickText(es.description, a.description),
    about: pickText(es.about, a.about),
    activities: pickList(es.activities, a.activities),
    members: pickText(es.members, a.members),
    brings: pickText(es.brings, a.brings),
  };
}

/** The degree in `locale`: name, campus, course names and topics. */
export function localizeDegree(d: Degree, locale: ContentLocale): Degree {
  if (locale !== "es") return d;
  const es = Object.hasOwn(DEGREES_ES, d.id) ? DEGREES_ES[d.id] : undefined;
  const name = Object.hasOwn(DEGREE_NAMES_ES, d.id) ? DEGREE_NAMES_ES[d.id] : "";
  const courses = es?.courses ?? {};
  return {
    ...d,
    name: pickText(name, d.name),
    campus: pickText(es?.campus, d.campus),
    courses: d.courses.map((c) => {
      const course = Object.hasOwn(courses, c.id) ? courses[c.id] : undefined;
      return {
        ...c,
        name: pickText(course?.name, c.name),
        topics: pickList(course?.topics, c.topics),
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Creatures
// ---------------------------------------------------------------------------

function parseContributionList(value: unknown): CreatureContribution[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list = value.flatMap((v): CreatureContribution[] => {
    if (typeof v !== "object" || v === null) return [];
    const { associationId, role } = v as Record<string, unknown>;
    return typeof associationId === "string" && nonEmpty(role) ? [{ associationId, role }] : [];
  });
  return list.length === value.length ? list : undefined;
}

/** One translation entry from the `i18n` jsonb, or null when it is unusable. */
export function parseCreatureTranslation(value: unknown): CreatureTranslation | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (!nonEmpty(v.title) || !nonEmpty(v.summary) || !nonEmpty(v.topic)) return null;
  const out: CreatureTranslation = { title: v.title, summary: v.summary, topic: v.topic };
  if (nonEmpty(v.twist)) out.twist = v.twist;
  if (nonEmpty(v.fromYourIdea)) out.fromYourIdea = v.fromYourIdea;
  const contributions = parseContributionList(v.contributions);
  if (contributions) out.contributions = contributions;
  return out;
}

/**
 * Reads the `creatures.i18n` jsonb. Unknown locales and malformed entries are
 * dropped, so a bad row never breaks a page.
 */
export function parseCreatureI18n(value: unknown): CreatureI18n {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const out: CreatureI18n = {};
  for (const locale of CONTENT_LOCALES) {
    const raw = (value as Record<string, unknown>)[locale];
    const entry = raw === undefined ? null : parseCreatureTranslation(raw);
    if (entry) out[locale] = entry;
  }
  return out;
}

/** The fields a creature needs to be shown in another language. */
type Localizable = Pick<Creature, "title" | "summary" | "description" | "topic" | "contributions"> &
  Partial<Pick<Creature, "twist" | "fromYourIdea" | "sourceLocale" | "i18n">>;

/** The language the creature's texts are shown in for a visitor in `locale`. */
export function shownLocale(c: Pick<Creature, "sourceLocale" | "i18n">, locale: ContentLocale): ContentLocale {
  const source = c.sourceLocale ?? "en";
  if (locale === source) return source;
  return c.i18n?.[locale] ? locale : source;
}

/**
 * `lang` for the creature texts: the language they are shown in when it is
 * not the page language (no translation yet), otherwise undefined.
 */
export function contentLangFor(
  c: Pick<Creature, "sourceLocale" | "i18n">,
  locale: ContentLocale,
): ContentLocale | undefined {
  const shown = shownLocale(c, locale);
  return shown === locale ? undefined : shown;
}

/** True when the visitor's language differs from the creature's and no translation exists yet. */
export function needsTranslation(
  c: Pick<Creature, "sourceLocale" | "i18n">,
  locale: ContentLocale,
): boolean {
  return shownLocale(c, locale) !== locale;
}

/**
 * Contributions in `locale`: the translated role for each base contribution,
 * matched by association id. A missing role keeps the original.
 */
function localizeContributions(
  base: readonly CreatureContribution[],
  translated: readonly CreatureContribution[] | undefined,
): CreatureContribution[] {
  if (!translated) return base.map((c) => ({ ...c }));
  return base.map((c) => {
    const t = translated.find((x) => x.associationId === c.associationId);
    return { associationId: c.associationId, role: pickText(t?.role, c.role) };
  });
}

/**
 * The creature in `locale`. The base columns are used when the creature was
 * written in that language, or when there is no translation yet; otherwise
 * each translated field replaces the original (an empty field keeps it).
 * The description follows the translated summary, as lab creatures keep the
 * two equal and seed creatures only have a summary.
 */
export function localizeCreature<C extends Localizable>(c: C, locale: ContentLocale): C {
  const source = c.sourceLocale ?? "en";
  if (locale === source) return c;
  const t = c.i18n?.[locale];
  if (!t) return c;
  const summary = pickText(t.summary, c.summary);
  return {
    ...c,
    title: pickText(t.title, c.title),
    summary,
    description: nonEmpty(t.summary) ? summary : c.description,
    topic: pickText(t.topic, c.topic),
    twist: c.twist === undefined ? undefined : pickText(t.twist, c.twist),
    fromYourIdea: c.fromYourIdea === undefined ? undefined : pickText(t.fromYourIdea, c.fromYourIdea),
    contributions: localizeContributions(c.contributions, t.contributions),
  };
}

/**
 * A pre-generated demo creature (data/demo-creatures.json, English) in
 * `locale`, with the Spanish texts of data/i18n/demo-creatures.es.json.
 */
export function localizeDemoCreature<
  D extends Pick<Creature, "id" | "title" | "summary" | "description" | "topic" | "contributions">,
>(d: D, locale: ContentLocale): D {
  if (locale !== "es") return d;
  const es = Object.hasOwn(DEMO_CREATURES_ES, d.id) ? DEMO_CREATURES_ES[d.id] : undefined;
  if (!es) return d;
  const summary = pickText(es.summary, d.summary);
  return {
    ...d,
    title: pickText(es.title, d.title),
    summary,
    description: summary,
    topic: pickText(es.topic, d.topic),
    contributions: localizeContributions(d.contributions, parseContributionList(es.contributions)),
  };
}
