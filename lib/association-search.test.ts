import { describe, expect, it } from "vitest";
import associationsJson from "../data/associations.json";
import {
  INTEREST_GROUPS,
  MAX_QUERY_LENGTH,
  buildSearchIndex,
  filterAssociations,
  interestOf,
  normalizeText,
  parseInterest,
  queryTerms,
} from "./association-search";
import { getAssociations } from "./static-data";

// Phase 8, requirement 11: search in English and Spanish ignoring accents
// and case, and interest chips that group the categories.

const EN = getAssociations({ locale: "en" });
const ES = getAssociations({ locale: "es" });
const INDEX = buildSearchIndex(EN, ES);
const ids = (list: { id: string }[]) => list.map((a) => a.id);

describe("normalizeText", () => {
  it("lowercases, removes accents and collapses whitespace", () => {
    expect(normalizeText("  Álgebra   ÚNICA\tñandú ")).toBe("algebra unica nandu");
  });

  it("makes accented and plain queries equal", () => {
    expect(queryTerms("Competición")).toEqual(queryTerms("competicion"));
    expect(queryTerms("   ")).toEqual([]);
  });

  it("ignores anything past the maximum query length", () => {
    const long = `${"a".repeat(MAX_QUERY_LENGTH)}zzz`;
    expect(queryTerms(long)).toEqual(["a".repeat(MAX_QUERY_LENGTH)]);
  });
});

describe("interest groups", () => {
  it("are the four groups of requirement 11.3", () => {
    expect(Object.fromEntries(INTEREST_GROUPS.map((g) => [g.id, [...g.categories]]))).toEqual({
      tech: ["aerospace", "open-source", "ai", "computing", "ai-business"],
      business: ["finance", "consulting", "entrepreneurship"],
      society: ["law", "debate", "journalism", "talks"],
      culture: ["culture", "international", "intercultural"],
    });
  });

  it("put every association category in exactly one group", () => {
    for (const a of associationsJson) {
      const groups = INTEREST_GROUPS.filter((g) =>
        (g.categories as readonly string[]).includes(a.category),
      );
      expect(groups, a.id).toHaveLength(1);
      expect(interestOf(a.category)).toBe(groups[0].id);
    }
  });

  it("parses only known interests from the URL", () => {
    expect(parseInterest("tech")).toBe("tech");
    expect(parseInterest("Tech")).toBeNull();
    expect(parseInterest("")).toBeNull();
    expect(parseInterest(null)).toBeNull();
    expect(parseInterest("__proto__")).toBeNull();
  });
});

describe("filterAssociations", () => {
  it("returns every association, in order, with no query and no interest", () => {
    expect(ids(filterAssociations(EN, INDEX, "", null))).toEqual(ids(EN));
  });

  it("finds every association by its name, any case", () => {
    for (const a of EN) {
      expect(ids(filterAssociations(EN, INDEX, a.name.toUpperCase(), null)), a.id).toContain(a.id);
    }
  });

  it("matches English and Spanish texts, with or without accents", () => {
    // "rocket" is in Ad Monstra's English activities, "cohetes" in its Spanish ones.
    expect(ids(filterAssociations(EN, INDEX, "rocket", null))).toContain("ad-monstra");
    expect(ids(filterAssociations(EN, INDEX, "COHETES", null))).toContain("ad-monstra");
    // Spanish "Competición" typed without the accent.
    expect(ids(filterAssociations(EN, INDEX, "competicion", null))).toContain("ad-monstra");
    // The language of the displayed list does not change the matches.
    expect(ids(filterAssociations(ES, INDEX, "rocket", null))).toEqual(
      ids(filterAssociations(EN, INDEX, "rocket", null)),
    );
  });

  it("searches tagline, description, about, activities, members and brings", () => {
    const ghoul = EN.find((a) => a.id === "ghoul")!;
    for (const field of [
      ghoul.tagline,
      ghoul.description,
      ghoul.about,
      ...ghoul.activities,
      ghoul.members,
      ghoul.brings,
    ]) {
      expect(ids(filterAssociations(EN, INDEX, field, null)), field).toContain("ghoul");
    }
  });

  it("needs every word of the query", () => {
    expect(ids(filterAssociations(EN, INDEX, "linux", null))).toContain("ghoul");
    expect(ids(filterAssociations(EN, INDEX, "linux zzzunknownzzz", null))).toEqual([]);
  });

  it("keeps only the associations of the chosen interest", () => {
    const tech = filterAssociations(EN, INDEX, "", "tech");
    expect(tech.length).toBeGreaterThan(0);
    for (const a of tech) expect(interestOf(a.category)).toBe("tech");
    expect(ids(filterAssociations(EN, INDEX, "linux", "business"))).toEqual([]);
    expect(ids(filterAssociations(EN, INDEX, "linux", "tech"))).toContain("ghoul");
  });

  it("splits the list across the four interests with nothing left out", () => {
    const total = INTEREST_GROUPS.reduce(
      (sum, g) => sum + filterAssociations(EN, INDEX, "", g.id).length,
      0,
    );
    expect(total).toBe(EN.length);
  });
});
