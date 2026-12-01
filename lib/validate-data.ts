import type { Association, Creature, Degree } from "./types";

export const MIN_ASSOCIATIONS = 2;
export const MAX_ASSOCIATIONS = 3;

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
