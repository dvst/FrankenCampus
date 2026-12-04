import { DESCRIPTION_MAX, PAIR_SIZE, PROPOSED_TOPIC_MAX, ROLE_MAX } from "./lab";
import type { Association, Creature, Degree, DegreeMeta } from "./types";

export const MIN_ASSOCIATIONS = 2;
export const MAX_ASSOCIATIONS = 3;

export type PairCreatureData = {
  id: string;
  topic: string;
  description: string;
  associationIds: string[];
  contributions: { associationId: string; role: string }[];
};

/**
 * Phase 7 (req 1.4, 2.6): strict check for creatures that must be pairs, such
 * as data/demo-creatures.json. Exactly 2 distinct known associations, topic
 * and description within limits, one contribution per association.
 * data/creatures.json keeps legacy creatures and uses validateCreatures.
 */
export function validatePairCreatures(
  creatures: PairCreatureData[],
  associations: Association[],
): string[] {
  const known = new Set(associations.map((a) => a.id));
  const errors: string[] = [];
  for (const c of creatures) {
    const ids = c.associationIds;
    for (const id of ids) {
      if (!known.has(id)) errors.push(`${c.id}: unknown association "${id}"`);
    }
    if (ids.length !== PAIR_SIZE || new Set(ids).size !== PAIR_SIZE) {
      errors.push(`${c.id}: needs exactly ${PAIR_SIZE} distinct associations`);
    }
    const topic = c.topic?.trim() ?? "";
    if (topic.length < 1 || topic.length > PROPOSED_TOPIC_MAX) {
      errors.push(`${c.id}: topic must be 1-${PROPOSED_TOPIC_MAX} characters`);
    }
    const description = c.description?.trim() ?? "";
    if (description.length < 1 || description.length > DESCRIPTION_MAX) {
      errors.push(`${c.id}: description must be 1-${DESCRIPTION_MAX} characters`);
    }
    const contributions = c.contributions ?? [];
    const contribIds = contributions.map((x) => x.associationId);
    if (
      contributions.length !== ids.length ||
      new Set(contribIds).size !== contribIds.length ||
      !contribIds.every((id) => ids.includes(id))
    ) {
      errors.push(`${c.id}: contributions must have one entry per association`);
    }
    for (const x of contributions) {
      const role = x.role?.trim() ?? "";
      if (role.length < 1 || role.length > ROLE_MAX) {
        errors.push(`${c.id}: role for "${x.associationId}" must be 1-${ROLE_MAX} characters`);
      }
    }
  }
  return errors;
}

/** Returns a list of human-readable integrity errors (empty when data is valid). */
export function validateCreatures(
  creatures: Creature[],
  associations: Association[],
  degrees: Degree[],
): string[] {
  const associationIds = new Set(associations.map((a) => a.id));
  const degreeIds = new Set(degrees.map((d) => d.id));
  const errors: string[] = [];

  for (const c of creatures) {
    for (const id of c.associationIds) {
      if (!associationIds.has(id)) {
        errors.push(`${c.id}: unknown association "${id}"`);
      }
    }
    for (const id of c.degreeIds) {
      if (!degreeIds.has(id)) {
        errors.push(`${c.id}: unknown degree "${id}"`);
      }
    }
    const n = c.associationIds.length;
    if (n < MIN_ASSOCIATIONS || n > MAX_ASSOCIATIONS) {
      errors.push(
        `${c.id}: has ${n} associations, expected ${MIN_ASSOCIATIONS}-${MAX_ASSOCIATIONS}`,
      );
    }
  }
  return errors;
}

/**
 * Phase 8 (req 1.1, 6.1): every degree has an identity entry in
 * data/degrees-meta.json (2-letter code, icon, hex colour, Spanish name and a
 * demo student name), and there are no entries for unknown degrees.
 */
export function validateDegreeMeta(
  degrees: Degree[],
  meta: Record<string, Partial<DegreeMeta>>,
): string[] {
  const errors: string[] = [];
  const ids = new Set(degrees.map((d) => d.id));
  for (const d of degrees) {
    const m = Object.hasOwn(meta, d.id) ? meta[d.id] : undefined;
    if (!m) {
      errors.push(`${d.id}: missing degree meta`);
      continue;
    }
    if (typeof m.code !== "string" || !/^[A-Z]{2}$/.test(m.code)) {
      errors.push(`${d.id}: code must be 2 capital letters`);
    }
    if (typeof m.color !== "string" || !/^#[0-9A-F]{6}$/i.test(m.color)) {
      errors.push(`${d.id}: color must be a hex colour`);
    }
    for (const key of ["icon", "name_es", "student"] as const) {
      if (typeof m[key] !== "string" || !m[key].trim()) {
        errors.push(`${d.id}: missing ${key}`);
      }
    }
  }
  for (const id of Object.keys(meta)) {
    if (!ids.has(id)) errors.push(`${id}: meta for an unknown degree`);
  }
  const codes = Object.values(meta).map((m) => m.code);
  if (new Set(codes).size !== codes.length) errors.push("degree codes must be unique");
  return errors;
}

export const ACTIVITIES_COUNT = 3;

/** Phase 7 (req 5.1): every association needs a complete profile. */
export function validateAssociationProfiles(
  associations: Association[],
): string[] {
  const errors: string[] = [];
  for (const a of associations) {
    for (const key of ["tagline", "about", "members", "brings"] as const) {
      if (typeof a[key] !== "string" || !a[key].trim()) {
        errors.push(`${a.id}: missing ${key}`);
      }
    }
    const acts = a.activities;
    if (
      !Array.isArray(acts) ||
      acts.length !== ACTIVITIES_COUNT ||
      acts.some((x) => typeof x !== "string" || !x.trim())
    ) {
      errors.push(`${a.id}: needs exactly ${ACTIVITIES_COUNT} activities`);
    }
  }
  return errors;
}

// ---------------------------------------------------------------------------
// Phase 8 (req 5.1): Spanish content files under data/i18n.
// ---------------------------------------------------------------------------

const ASSOCIATION_TEXT_FIELDS = ["tagline", "description", "about", "members", "brings"] as const;

/**
 * Every association has a complete Spanish entry in
 * data/i18n/associations.es.json (tagline, description, about, members,
 * brings and the same number of activities), and there are no entries for
 * unknown associations.
 */
export function validateAssociationTranslations(
  associations: Association[],
  es: Record<string, Partial<Record<string, unknown>>>,
): string[] {
  const errors: string[] = [];
  const ids = new Set(associations.map((a) => a.id));
  for (const a of associations) {
    const entry = Object.hasOwn(es, a.id) ? es[a.id] : undefined;
    if (!entry) {
      errors.push(`${a.id}: missing Spanish entry`);
      continue;
    }
    for (const key of ASSOCIATION_TEXT_FIELDS) {
      const v = entry[key];
      if (typeof v !== "string" || !v.trim()) errors.push(`${a.id}: missing Spanish ${key}`);
    }
    const acts = entry.activities;
    if (
      !Array.isArray(acts) ||
      acts.length !== a.activities.length ||
      acts.some((x) => typeof x !== "string" || !x.trim())
    ) {
      errors.push(`${a.id}: Spanish activities must match the ${a.activities.length} English ones`);
    }
  }
  for (const id of Object.keys(es)) {
    if (!ids.has(id)) errors.push(`${id}: Spanish entry for an unknown association`);
  }
  return errors;
}

/**
 * Every degree has a Spanish campus and, for every course, a Spanish name and
 * as many topics as the English course (data/i18n/degrees.es.json).
 */
export function validateDegreeTranslations(
  degrees: Degree[],
  es: Record<string, { campus?: unknown; courses?: Record<string, { name?: unknown; topics?: unknown }> }>,
): string[] {
  const errors: string[] = [];
  const ids = new Set(degrees.map((d) => d.id));
  for (const d of degrees) {
    const entry = Object.hasOwn(es, d.id) ? es[d.id] : undefined;
    if (!entry) {
      errors.push(`${d.id}: missing Spanish entry`);
      continue;
    }
    if (typeof entry.campus !== "string" || !entry.campus.trim()) {
      errors.push(`${d.id}: missing Spanish campus`);
    }
    const courses = entry.courses ?? {};
    for (const c of d.courses) {
      const course = Object.hasOwn(courses, c.id) ? courses[c.id] : undefined;
      if (!course || typeof course.name !== "string" || !course.name.trim()) {
        errors.push(`${d.id}/${c.id}: missing Spanish course name`);
      }
      const topics = course?.topics;
      if (
        !Array.isArray(topics) ||
        topics.length !== c.topics.length ||
        topics.some((t) => typeof t !== "string" || !t.trim())
      ) {
        errors.push(`${d.id}/${c.id}: Spanish topics must match the ${c.topics.length} English ones`);
      }
    }
  }
  for (const id of Object.keys(es)) {
    if (!ids.has(id)) errors.push(`${id}: Spanish entry for an unknown degree`);
  }
  return errors;
}

/**
 * Seed and demo creatures have a Spanish title, summary and topic and, when
 * the creature has contributions, one Spanish role per association
 * (data/i18n/creatures.es.json and data/i18n/demo-creatures.es.json).
 */
export function validateCreatureTranslations(
  creatures: { id: string; contributions?: { associationId: string }[] }[],
  es: Record<string, Partial<Record<string, unknown>>>,
): string[] {
  const errors: string[] = [];
  const ids = new Set(creatures.map((c) => c.id));
  for (const c of creatures) {
    const entry = Object.hasOwn(es, c.id) ? es[c.id] : undefined;
    if (!entry) {
      errors.push(`${c.id}: missing Spanish entry`);
      continue;
    }
    for (const key of ["title", "summary", "topic"] as const) {
      const v = entry[key];
      if (typeof v !== "string" || !v.trim()) errors.push(`${c.id}: missing Spanish ${key}`);
    }
    const base = (c.contributions ?? []).map((x) => x.associationId);
    if (base.length > 0) {
      const list = Array.isArray(entry.contributions) ? entry.contributions : [];
      const got = list.flatMap((x) =>
        typeof x === "object" && x !== null &&
        typeof (x as Record<string, unknown>).role === "string" &&
        ((x as Record<string, string>).role ?? "").trim()
          ? [(x as Record<string, string>).associationId]
          : [],
      );
      if (got.length !== base.length || !base.every((id) => got.includes(id))) {
        errors.push(`${c.id}: Spanish contributions must have one role per association`);
      }
    }
  }
  for (const id of Object.keys(es)) {
    if (!ids.has(id)) errors.push(`${id}: Spanish entry for an unknown creature`);
  }
  return errors;
}
