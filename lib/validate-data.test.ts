import { describe, expect, it } from "vitest";
import associations from "../data/associations.json";
import creatures from "../data/creatures.json";
import degrees from "../data/degrees.json";
import type { Association, Creature, Degree } from "./types";
import { validateCreatures } from "./validate-data";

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
