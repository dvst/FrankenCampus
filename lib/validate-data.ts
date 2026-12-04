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
