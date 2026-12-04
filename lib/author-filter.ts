import type { MessageKey } from "./i18n/format";
import type { CreatureStatus } from "./types";

// Status filter of the author grid (Phase 7, req 5.3).

export type AuthorFilter = "to-answer" | "all" | CreatureStatus;

/** Selected when the author page opens (Phase 7, req 6.2). */
export const DEFAULT_AUTHOR_FILTER: AuthorFilter = "to-answer";

/** Statuses in which an author can still answer (see RespondButtons). */
export function needsAnswer(
  status: CreatureStatus,
  myStates: readonly string[],
): boolean {
  return (
    (status === "voted" || status === "stitching") &&
    myStates.some((s) => s === "pending")
  );
}

/** Chips in order, each with the dictionary key of its label. */
export const AUTHOR_FILTERS: { id: AuthorFilter; labelKey: MessageKey }[] = [
  { id: "to-answer", labelKey: "author.filters.to-answer" },
  { id: "all", labelKey: "author.filters.all" },
  { id: "proposed", labelKey: "status.proposed.label" },
  { id: "voted", labelKey: "status.voted.label" },
  { id: "stitching", labelKey: "status.stitching.label" },
  { id: "alive", labelKey: "status.alive.label" },
];

export function filterByStatus<
  T extends { status: CreatureStatus; toAnswer?: boolean },
>(items: T[], filter: AuthorFilter): T[] {
  if (filter === "all") return items;
  if (filter === "to-answer") return items.filter((i) => i.toAnswer === true);
  return items.filter((i) => i.status === filter);
}

export function countByStatus(
  items: { status: CreatureStatus; toAnswer?: boolean }[],
): Record<AuthorFilter, number> {
  const counts: Record<AuthorFilter, number> = {
    "to-answer": 0,
    all: items.length,
    proposed: 0,
    voted: 0,
    stitching: 0,
    alive: 0,
  };
  for (const i of items) {
    counts[i.status] += 1;
    if (i.toAnswer) counts["to-answer"] += 1;
  }
  return counts;
}
