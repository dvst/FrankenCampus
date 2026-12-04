import { describe, expect, it } from "vitest";
import associationsEs from "../data/i18n/associations.es.json";
import {
  contentLangFor,
  localizeAssociation,
  localizeCreature,
  localizeDegree,
  localizeDemoCreature,
  needsTranslation,
  otherLocale,
  parseCreatureI18n,
} from "./i18n-data";
import { DEMO_CREATURES } from "./demo-creatures";
import { getAssociations, getDegree, getDegrees } from "./static-data";
import type { Creature } from "./types";

// Phase 8, requirement 5.1 and 5.3: associations, degrees and creatures in
// English and Spanish, falling back to the original text field by field.

describe("localizeAssociation", () => {
  const ghoul = getAssociations().find((a) => a.id === "ghoul")!;

  it("uses the Spanish profile and keeps name, initials, colour and category", () => {
    const es = localizeAssociation(ghoul, "es");
    expect(es.tagline).toBe(associationsEs.ghoul.tagline);
    expect(es.activities).toEqual(associationsEs.ghoul.activities);
    expect(es.brings).toBe(associationsEs.ghoul.brings);
    expect([es.name, es.initials, es.color, es.category]).toEqual([
      ghoul.name,
      ghoul.initials,
      ghoul.color,
      ghoul.category,
    ]);
  });

  it("returns English unchanged, and keeps English for an unknown id", () => {
    expect(localizeAssociation(ghoul, "en")).toBe(ghoul);
    const unknown = { ...ghoul, id: "no-such-association" };
    expect(localizeAssociation(unknown, "es")).toEqual(unknown);
  });

  it("is what getAssociations returns for a locale", () => {
    const es = getAssociations({ locale: "es" });
    expect(es.map((a) => a.id)).toEqual(getAssociations().map((a) => a.id));
    expect(es.find((a) => a.id === "ghoul")?.tagline).toBe(associationsEs.ghoul.tagline);
  });
});

describe("localizeDegree", () => {
  it("uses the Spanish name, campus, course names and topics", () => {
    const law = getDegree("law", "es")!;
    expect(law.name).toBe("Derecho");
    expect(law.campus).toBe("Campus Central");
    expect(law.courses.find((c) => c.id === "law-civil")?.topics).toContain("Contratos");
    // Ids never change.
    expect(law.courses.map((c) => c.id)).toEqual(getDegree("law")!.courses.map((c) => c.id));
  });

  it("falls back to English for a course without a Spanish entry", () => {
    const law = getDegree("law")!;
    const extra = { ...law, courses: [...law.courses, { id: "law-new", name: "New", topics: ["A"] }] };
    expect(localizeDegree(extra, "es").courses.at(-1)).toEqual({ id: "law-new", name: "New", topics: ["A"] });
  });

  it("sorts the Spanish list by its Spanish names", () => {
    const names = getDegrees("es").map((d) => d.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "es")));
    expect(names).toContain("Ingeniería Informática");
  });
});

describe("localizeCreature", () => {
  const base: Creature = {
    id: "c1",
    title: "Robots en el aula",
    summary: "Resumen en español.",
    description: "Resumen en español.",
    contributions: [
      { associationId: "ghoul", role: "Rol A" },
      { associationId: "ghost-press", role: "Rol B" },
    ],
    twist: "Giro",
    fromYourIdea: "Idea",
    format: "workshop",
    topic: "Tema",
    degreeIds: ["law"],
    associationIds: ["ghoul", "ghost-press"],
    votes: 0,
    status: "proposed",
    sourceLocale: "es",
    i18n: {
      en: {
        title: "Robots in class",
        summary: "English summary.",
        topic: "Topic",
        twist: "Twist",
        fromYourIdea: "Idea kept",
        contributions: [
          { associationId: "ghost-press", role: "Role B" },
          { associationId: "ghoul", role: "Role A" },
        ],
      },
    },
  };

  it("shows the base columns in the language the creature was written in", () => {
    expect(localizeCreature(base, "es")).toBe(base);
    expect(contentLangFor(base, "es")).toBeUndefined();
    expect(needsTranslation(base, "es")).toBe(false);
  });

  it("shows the translation in the other language, roles matched by association id", () => {
    const en = localizeCreature(base, "en");
    expect(en).toMatchObject({
      title: "Robots in class",
      summary: "English summary.",
      description: "English summary.",
      topic: "Topic",
      twist: "Twist",
      fromYourIdea: "Idea kept",
    });
    expect(en.contributions).toEqual([
      { associationId: "ghoul", role: "Role A" },
      { associationId: "ghost-press", role: "Role B" },
    ]);
    // Not translated: votes, ids, status.
    expect(en.associationIds).toEqual(base.associationIds);
    expect(contentLangFor(base, "en")).toBeUndefined();
  });

  it("falls back to the base columns when there is no translation, and says so", () => {
    const untranslated = { ...base, i18n: {} };
    expect(localizeCreature(untranslated, "en")).toBe(untranslated);
    expect(needsTranslation(untranslated, "en")).toBe(true);
    expect(contentLangFor(untranslated, "en")).toBe("es");
  });

  it("keeps the original for fields the translation lacks", () => {
    const partial: Creature = {
      ...base,
      i18n: { en: { title: "Only a title", summary: "S", topic: "T" } },
    };
    const en = localizeCreature(partial, "en");
    expect(en.title).toBe("Only a title");
    expect(en.twist).toBe("Giro");
    expect(en.contributions).toEqual(base.contributions);
  });

  it("treats creatures from before the migration as English", () => {
    const legacy = { ...base, sourceLocale: undefined, i18n: undefined };
    expect(localizeCreature(legacy, "en")).toBe(legacy);
    expect(needsTranslation(legacy, "es")).toBe(true);
    expect(otherLocale("en")).toBe("es");
  });
});

describe("parseCreatureI18n", () => {
  it("keeps valid entries and drops unknown locales and malformed ones", () => {
    expect(
      parseCreatureI18n({
        es: { title: "T", summary: "S", topic: "X", contributions: [{ associationId: "a", role: "r" }] },
        fr: { title: "T", summary: "S", topic: "X" },
        en: { title: "", summary: "S", topic: "X" },
      }),
    ).toEqual({
      es: { title: "T", summary: "S", topic: "X", contributions: [{ associationId: "a", role: "r" }] },
    });
    expect(parseCreatureI18n(null)).toEqual({});
    expect(parseCreatureI18n([])).toEqual({});
    expect(parseCreatureI18n("es")).toEqual({});
  });
});

describe("localizeDemoCreature", () => {
  it("has Spanish for every pre-generated demo creature", () => {
    for (const d of DEMO_CREATURES) {
      const es = localizeDemoCreature(d, "es");
      expect(es.title).not.toBe(d.title);
      expect(es.summary).not.toBe(d.summary);
      expect(es.description).toBe(es.summary);
      expect(es.contributions.map((c) => c.associationId)).toEqual(
        d.contributions.map((c) => c.associationId),
      );
      expect(es.contributions.every((c, i) => c.role !== d.contributions[i].role)).toBe(true);
    }
    expect(localizeDemoCreature(DEMO_CREATURES[0], "en")).toBe(DEMO_CREATURES[0]);
  });
});
