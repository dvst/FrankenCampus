// Phase 7 pair rule: every new creature combines exactly 2 associations.
export const PAIR_SIZE = 2;

/**
 * The association ids a creature shows: the first two, in stored order.
 * Legacy creatures with 3 associations render like pairs (requirement 2.5);
 * the drawing, the stitching animation and the badges all go through this.
 * Accepts a creature with `associationIds`, or the ids themselves.
 */
export function displayAssociations(
  creature: { associationIds: readonly string[] } | readonly string[],
): string[] {
  const ids = Array.isArray(creature)
    ? (creature as readonly string[])
    : (creature as { associationIds: readonly string[] }).associationIds;
  return ids.slice(0, PAIR_SIZE);
}

/**
 * A legacy creature has an association count other than 2. It stays readable
 * and is shown with a "Legacy" marker (requirements 1.6 and 1.8).
 * Accepts a creature with `associationIds`, or a plain association count.
 */
export function isLegacy(
  creature: { associationIds: readonly string[] } | number,
): boolean {
  const count =
    typeof creature === "number" ? creature : creature.associationIds.length;
  return count !== PAIR_SIZE;
}
