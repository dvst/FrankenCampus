import { buildDemoCreature, hashString, normaliseText } from "./demo-creatures";
import { SUGGESTION_COUNT, pairKey, type Suggestion } from "./lab-suggestions";
import { CATEGORY_ES } from "./demo-creatures";
import { localizeAssociation } from "./i18n-data";
import { getAssociations } from "./static-data";
import type { Association, ContentLocale } from "./types";

// Demo vault for lab suggestions (Phase 8, requirement 9.9). Used when Amazon
// Bedrock is unavailable: 3 pairs chosen by keyword overlap between the idea
// and each association's brings, activities and category, with ties broken by
// a hash of the idea, so the same idea always gets the same 3 pairs. Each
// suggestion is built with the Phase 7 demo template (buildDemoCreature).
// No model call, no database access. Phase 8 (req 9.8): the texts are in the
// active language; the pairs match ideas written in English or Spanish and do
// not depend on the language.

const MIN_WORD = 4;

function words(text: string): string[] {
  return normaliseText(text)
    .split(" ")
    .filter((w) => w.length >= MIN_WORD);
}

/** True when two words match exactly or one is a prefix of the other ("robot" / "robotics"). */
function wordsMatch(a: string, b: string): boolean {
  return a === b || a.startsWith(b) || b.startsWith(a);
}

/**
 * How many distinct idea words appear in the association's brings, activities
 * and category, in English or Spanish (data/i18n/associations.es.json).
 */
export function keywordScore(idea: string, association: Association): number {
  const ideaWords = new Set(words(idea));
  const es = localizeAssociation(association, "es");
  const profile = words(
    [
      association.brings,
      ...(association.activities ?? []),
      association.category.replace(/-/g, " "),
      es.brings,
      ...(es.activities ?? []),
      CATEGORY_ES[association.category] ?? "",
    ].join(" "),
  );
  let score = 0;
  for (const w of ideaWords) if (profile.some((p) => wordsMatch(w, p))) score += 1;
  return score;
}

/**
 * The 3 pairs for an idea: every pair of matchable associations ranked by the
 * sum of both keyword scores, ties broken by a hash of idea + pair. The first
 * pass keeps pairs that share no association with an earlier pick, for
 * variety; a second pass fills up with any other distinct pair.
 */
export function pickDemoPairs(
  idea: string,
  associations: readonly Association[] = getAssociations({ matchableOnly: true }),
): [string, string][] {
  const scores = new Map(associations.map((a) => [a.id, keywordScore(idea, a)]));
  const ids = associations.map((a) => a.id).sort();
  const pairs: { ids: [string, string]; score: number; tie: number }[] = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const pair: [string, string] = [ids[i], ids[j]];
      pairs.push({
        ids: pair,
        score: (scores.get(pair[0]) ?? 0) + (scores.get(pair[1]) ?? 0),
        tie: hashString(`${normaliseText(idea)}|${pairKey(pair)}`),
      });
    }
  }
  pairs.sort((x, y) => y.score - x.score || x.tie - y.tie);

  const picked: [string, string][] = [];
  const used = new Set<string>();
  for (const p of pairs) {
    if (picked.length === SUGGESTION_COUNT) break;
    if (used.has(p.ids[0]) || used.has(p.ids[1])) continue;
    picked.push(p.ids);
    used.add(p.ids[0]);
    used.add(p.ids[1]);
  }
  const keys = new Set(picked.map(pairKey));
  for (const p of pairs) {
    if (picked.length === SUGGESTION_COUNT) break;
    if (keys.has(pairKey(p.ids))) continue;
    picked.push(p.ids);
    keys.add(pairKey(p.ids));
  }
  return picked;
}

/** 3 demo suggestions for an idea and degree, each with a different pair, in `locale`. */
export function buildDemoSuggestions(input: {
  idea: string;
  degreeId: string;
  locale?: ContentLocale;
}): Suggestion[] {
  return pickDemoPairs(input.idea).map((pair) => {
    const c = buildDemoCreature({
      idea: input.idea,
      degreeId: input.degreeId,
      associationIds: pair,
      locale: input.locale,
    });
    const [a, b] = c.associationIds;
    return {
      associationIds: [a, b],
      topic: c.topic,
      title: c.title,
      format: c.format,
      summary: c.description,
      twist: c.twist ?? "",
      fromYourIdea: c.fromYourIdea ?? "",
      contributions: [a, b].map((id) => ({
        associationId: id,
        role: c.contributions.find((x) => x.associationId === id)?.role ?? "",
      })),
    };
  });
}
