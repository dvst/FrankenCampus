// Association search (Phase 8, requirement 11).
//
// The server builds a normalised text per association from its English and
// Spanish fields (name, tagline, description, about, activities, members,
// brings) and hands it to the browser, which filters as the visitor types
// with no request. Normalised means lowercase, accents removed and
// whitespace collapsed, so "álgebra", "ALGEBRA" and "algebra" are equal.
//
// The module imports no data, so the browser bundle stays small: the page
// passes the English and Spanish associations (getAssociations with each
// locale, lib/i18n-data.ts) to buildSearchIndex on the server.
//
// Pure module with relative imports (Vitest has no path aliases).
import type { Association } from "./types";

/** Interest chips and the association categories each one groups (req 11.3). */
export const INTEREST_GROUPS = [
  { id: "tech", categories: ["aerospace", "open-source", "ai", "computing", "ai-business"] },
  { id: "business", categories: ["finance", "consulting", "entrepreneurship"] },
  { id: "society", categories: ["law", "debate", "journalism", "talks"] },
  { id: "culture", categories: ["culture", "international", "intercultural"] },
] as const;

export type InterestId = (typeof INTEREST_GROUPS)[number]["id"];

/** Longest query kept from the URL or the input. */
export const MAX_QUERY_LENGTH = 100;

/** The interest in a URL value, or null when it is missing or unknown. */
export function parseInterest(value: unknown): InterestId | null {
  return INTEREST_GROUPS.find((g) => g.id === value)?.id ?? null;
}

/** The interest a category belongs to, or null for a category no chip groups. */
export function interestOf(category: string): InterestId | null {
  return (
    INTEREST_GROUPS.find((g) => (g.categories as readonly string[]).includes(category))?.id ??
    null
  );
}

/** Lowercase, accents removed, whitespace collapsed. */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** The searched fields of one association, in one language. */
function fieldsOf(a: Association): string[] {
  return [a.name, a.tagline, a.description, a.about, ...a.activities, a.members, a.brings];
}

/**
 * Normalised searchable text per association id, from every language version
 * given (English and Spanish), matched by id.
 */
export function buildSearchIndex(
  ...versions: readonly (readonly Association[])[]
): Record<string, string> {
  const fields = new Map<string, string[]>();
  for (const list of versions) {
    for (const a of list) fields.set(a.id, [...(fields.get(a.id) ?? []), ...fieldsOf(a)]);
  }
  return Object.fromEntries(
    [...fields].map(([id, texts]) => [id, normalizeText(texts.join(" "))]),
  );
}

/** Normalised words of a query; an empty list matches everything. */
export function queryTerms(query: string): string[] {
  const normalized = normalizeText(query.slice(0, MAX_QUERY_LENGTH));
  return normalized === "" ? [] : normalized.split(" ");
}

/**
 * The associations that match every word of `query` (in either language) and
 * belong to `interest` (null for any), in their original order.
 */
export function filterAssociations<A extends Pick<Association, "id" | "category">>(
  associations: readonly A[],
  index: Readonly<Record<string, string>>,
  query: string,
  interest: InterestId | null,
): A[] {
  const terms = queryTerms(query);
  return associations.filter((a) => {
    if (interest && interestOf(a.category) !== interest) return false;
    if (terms.length === 0) return true;
    const text = Object.hasOwn(index, a.id) ? index[a.id] : "";
    return terms.every((term) => text.includes(term));
  });
}
