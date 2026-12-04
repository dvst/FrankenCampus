// Relative imports so Vitest (no path aliases configured) can load this module.
import associationsJson from "../data/associations.json";
import degreesJson from "../data/degrees.json";
import degreesMetaJson from "../data/degrees-meta.json";
import { localizeAssociation, localizeDegree } from "./i18n-data";
import type {
  Association,
  ContentLocale,
  Degree,
  DegreeChipData,
  DegreeMeta,
} from "./types";

// Degrees and associations are imported from /data at build time instead of
// being read from Supabase (requirement 1.1). The seed script writes the same
// JSON into the database, where the rows are still needed as foreign keys for
// creatures, votes and authors. Change the JSON, then run `npm run seed`.

// `matchable` is optional in the JSON and defaults to true, like the column.
type AssociationEntry = Association & { matchable?: boolean };

const ASSOCIATIONS: readonly AssociationEntry[] = associationsJson;

// Same order the database query used: by name.
const DEGREES: readonly Degree[] = [...degreesJson].sort((a, b) =>
  a.name.localeCompare(b.name, "en"),
);

const DEGREE_BY_ID = new Map(DEGREES.map((d) => [d.id, d]));

// Phase 8: icon, colour, code, Spanish name and demo student per degree.
// Kept apart from Degree so the degree rows keep their database shape;
// validateDegreeMeta (lib/validate-data.ts) checks every degree has an entry.
const DEGREE_META: Readonly<Record<string, DegreeMeta>> = degreesMetaJson;

function toAssociation(a: AssociationEntry): Association {
  return {
    id: a.id,
    name: a.name,
    initials: a.initials,
    category: a.category,
    color: a.color,
    tagline: a.tagline,
    description: a.description,
    about: a.about,
    activities: a.activities,
    members: a.members,
    brings: a.brings,
  };
}

/**
 * Every degree, sorted by name in `locale` (Phase 8, req 5.1: Spanish names,
 * campus, courses and topics come from lib/i18n-data.ts). English by default.
 */
export function getDegrees(locale: ContentLocale = "en"): Degree[] {
  if (locale === "en") return [...DEGREES];
  return DEGREES.map((d) => localizeDegree(d, locale)).sort((a, b) =>
    a.name.localeCompare(b.name, locale),
  );
}

export function getDegree(id: string, locale: ContentLocale = "en"): Degree | null {
  const degree = DEGREE_BY_ID.get(id);
  return degree ? localizeDegree(degree, locale) : null;
}

/** Identity of one degree (icon, colour, code…), or null for unknown ids. */
export function getDegreeMeta(id: string): DegreeMeta | null {
  return Object.hasOwn(DEGREE_META, id) ? { ...DEGREE_META[id] } : null;
}

/**
 * Everything the DegreeChip needs for one degree, with the name in `locale`
 * (Phase 8, req 1.2). Null for unknown ids or degrees without meta.
 */
export function getDegreeChip(
  id: string,
  locale: ContentLocale = "en",
): DegreeChipData | null {
  const degree = getDegree(id, locale);
  const meta = getDegreeMeta(id);
  if (!degree || !meta) return null;
  return { id, name: degree.name, icon: meta.icon, code: meta.code, color: meta.color };
}
/** Chips for a list of degree ids, in the given order, skipping unknown ids. */
export function getDegreeChips(
  ids: readonly string[],
  locale: ContentLocale = "en",
): DegreeChipData[] {
  return [...new Set(ids)].flatMap((id) => {
    const chip = getDegreeChip(id, locale);
    return chip ? [chip] : [];
  });
}
/** Copy of the whole degree identity map, keyed by degree id. */
export function getDegreesMeta(): Record<string, DegreeMeta> {
  return Object.fromEntries(
    Object.entries(DEGREE_META).map(([id, m]) => [id, { ...m }]),
  );
}

/**
 * Associations in file order. `locale` gives the profile texts in that
 * language (names never change); English by default.
 */
export function getAssociations(
  options: { matchableOnly?: boolean; locale?: ContentLocale } = {},
): Association[] {
  const locale = options.locale ?? "en";
  return ASSOCIATIONS.filter(
    (a) => !options.matchableOnly || a.matchable !== false,
  ).map((a) => localizeAssociation(toAssociation(a), locale));
}
