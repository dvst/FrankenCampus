import type { CreatureContribution } from "./types";

/**
 * Reads the `contributions` jsonb column. Legacy and demo creatures have null;
 * malformed entries are dropped so a bad row never breaks a page.
 */
export function parseContributions(value: unknown): CreatureContribution[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v): CreatureContribution[] => {
    if (typeof v !== "object" || v === null) return [];
    const { associationId, role } = v as Record<string, unknown>;
    return typeof associationId === "string" &&
      typeof role === "string" &&
      role.trim() !== ""
      ? [{ associationId, role }]
      : [];
  });
}
