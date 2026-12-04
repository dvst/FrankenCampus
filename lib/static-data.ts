// Relative imports so Vitest (no path aliases configured) can load this module.
import associationsJson from "../data/associations.json";
import degreesJson from "../data/degrees.json";
import degreesMetaJson from "../data/degrees-meta.json";
import type { Association, Degree, DegreeMeta } from "./types";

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

export function getDegrees(): Degree[] {
  return [...DEGREES];
}

export function getDegree(id: string): Degree | null {
  return DEGREE_BY_ID.get(id) ?? null;
}

/** Identity of one degree (icon, colour, code…), or null for unknown ids. */
export function getDegreeMeta(id: string): DegreeMeta | null {
  return Object.hasOwn(DEGREE_META, id) ? { ...DEGREE_META[id] } : null;
}

/** Copy of the whole degree identity map, keyed by degree id. */
export function getDegreesMeta(): Record<string, DegreeMeta> {
  return Object.fromEntries(
    Object.entries(DEGREE_META).map(([id, m]) => [id, { ...m }]),
  );
}

export function getAssociations(
  options: { matchableOnly?: boolean } = {},
): Association[] {
  return ASSOCIATIONS.filter(
    (a) => !options.matchableOnly || a.matchable !== false,
  ).map(toAssociation);
}
