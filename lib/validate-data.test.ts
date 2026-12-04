import { describe, expect, it } from "vitest";
import associations from "../data/associations.json";
import creatures from "../data/creatures.json";
import degrees from "../data/degrees.json";
import degreesMeta from "../data/degrees-meta.json";
import type { Association, Creature, Degree, DegreeMeta } from "./types";
import {
  validateAssociationProfiles,
  validateCreatures,
  validateDegreeMeta,
  validatePairCreatures,
} from "./validate-data";

const A = associations as Association[];
const D = degrees as Degree[];
const C = creatures as Creature[];

describe("seed data integrity", () => {
  it("has no invalid creatures", () => {
    expect(validateCreatures(C, A, D)).toEqual([]);
  });
});

describe("validateCreatures", () => {
  const good: Creature = {
    ...C[0],
    associationIds: [A[0].id, A[1].id],
    degreeIds: [D[0].id],
  };

  it("accepts a valid creature", () => {
    expect(validateCreatures([good], A, D)).toEqual([]);
  });

  it("rejects an unknown association", () => {
    const bad = { ...good, associationIds: [A[0].id, "assoc-nope"] };
    expect(validateCreatures([bad], A, D)).toHaveLength(1);
  });

  it("rejects an unknown degree", () => {
    const bad = { ...good, degreeIds: ["no-such-degree"] };
    expect(validateCreatures([bad], A, D)).toHaveLength(1);
  });

  it("rejects fewer than 2 associations", () => {
    const bad = { ...good, associationIds: [A[0].id] };
    expect(validateCreatures([bad], A, D)).toHaveLength(1);
  });

  it("rejects more than 3 associations", () => {
    const bad = { ...good, associationIds: A.slice(0, 4).map((a) => a.id) };
    expect(validateCreatures([bad], A, D)).toHaveLength(1);
  });
});

describe("validatePairCreatures", () => {
  const [a, b, c] = A;
  const good = {
    id: "p",
    topic: "A topic",
    description: "A description.",
    associationIds: [a.id, b.id],
    contributions: [
      { associationId: a.id, role: "Does A." },
      { associationId: b.id, role: "Does B." },
    ],
  };

  it("accepts a pair with topic, description and contributions", () => {
    expect(validatePairCreatures([good], A)).toEqual([]);
  });

  it("rejects 3 associations, duplicates and unknown ids", () => {
    expect(
      validatePairCreatures([{ ...good, associationIds: [a.id, b.id, c.id] }], A).length,
    ).toBeGreaterThan(0);
    expect(
      validatePairCreatures([{ ...good, associationIds: [a.id, a.id] }], A).length,
    ).toBeGreaterThan(0);
    expect(
      validatePairCreatures([{ ...good, associationIds: [a.id, "nope"] }], A).length,
    ).toBeGreaterThan(0);
  });

  it("rejects over-long or empty topic, description and role", () => {
    expect(validatePairCreatures([{ ...good, topic: "t".repeat(121) }], A)).toHaveLength(1);
    expect(validatePairCreatures([{ ...good, topic: " " }], A)).toHaveLength(1);
    expect(validatePairCreatures([{ ...good, description: "d".repeat(401) }], A)).toHaveLength(1);
    expect(
      validatePairCreatures(
        [{ ...good, contributions: [good.contributions[0], { associationId: b.id, role: "r".repeat(161) }] }],
        A,
      ),
    ).toHaveLength(1);
  });

  it("rejects contributions that do not match the pair", () => {
    expect(
      validatePairCreatures(
        [{ ...good, contributions: [good.contributions[0], { associationId: c.id, role: "x" }] }],
        A,
      ),
    ).toHaveLength(1);
    expect(
      validatePairCreatures([{ ...good, contributions: [good.contributions[0]] }], A),
    ).toHaveLength(1);
  });
});

describe("validateAssociationProfiles", () => {
  it("accepts the provided associations", () => {
    expect(validateAssociationProfiles(A)).toEqual([]);
  });
  it("rejects missing fields and a wrong activity count", () => {
    const bad = { ...A[0], about: " ", activities: ["x"] };
    const errors = validateAssociationProfiles([bad]);
    expect(errors.some((e) => e.includes("about"))).toBe(true);
    expect(errors.some((e) => e.includes("activities"))).toBe(true);
  });
});

describe("validateDegreeMeta (Phase 8, req 1.1)", () => {
  const meta = degreesMeta as Record<string, DegreeMeta>;
  it("accepts data/degrees-meta.json: every degree has complete meta", () => {
    expect(validateDegreeMeta(D, meta)).toEqual([]);
  });
  it("flags a degree without meta and meta for an unknown degree", () => {
    const { [D[0].id]: _dropped, ...rest } = meta;
    void _dropped;
    const errors = validateDegreeMeta(D, { ...rest, ghost: meta[D[1].id] });
    expect(errors).toContain(`${D[0].id}: missing degree meta`);
    expect(errors).toContain("ghost: meta for an unknown degree");
  });
  it("flags a bad code, colour or missing student name", () => {
    const bad = { ...meta, [D[0].id]: { ...meta[D[0].id], code: "c", color: "blue", student: " " } };
    expect(validateDegreeMeta(D, bad)).toEqual(
      expect.arrayContaining([
        `${D[0].id}: code must be 2 capital letters`,
        `${D[0].id}: color must be a hex colour`,
        `${D[0].id}: missing student`,
      ]),
    );
  });
});
