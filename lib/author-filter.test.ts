import { describe, expect, it } from "vitest";
import {
  DEFAULT_AUTHOR_FILTER,
  countByStatus,
  filterByStatus,
  needsAnswer,
} from "./author-filter";
import type { CreatureStatus } from "./types";

const items: { id: string; status: CreatureStatus }[] = [
  { id: "a", status: "alive" },
  { id: "b", status: "voted" },
  { id: "c", status: "alive" },
];

describe("author filter", () => {
  it("returns everything for all", () => {
    expect(filterByStatus(items, "all")).toHaveLength(3);
  });
  it("filters by status", () => {
    expect(filterByStatus(items, "alive").map((i) => i.id)).toEqual(["a", "c"]);
    expect(filterByStatus(items, "proposed")).toEqual([]);
  });
  it("counts per status", () => {
    expect(countByStatus(items)).toEqual({
      all: 3,
      proposed: 0,
      voted: 1,
      stitching: 0,
      alive: 2,
      "to-answer": 0,
    });
  });
  it("selects To answer by default and filters on toAnswer", () => {
    expect(DEFAULT_AUTHOR_FILTER).toBe("to-answer");
    const q = [
      { id: "a", status: "voted" as const, toAnswer: true },
      { id: "b", status: "voted" as const, toAnswer: false },
    ];
    expect(filterByStatus(q, "to-answer").map((i) => i.id)).toEqual(["a"]);
    expect(countByStatus(q)["to-answer"]).toBe(1);
  });
  it("needs an answer only when voted or stitching with a pending own state", () => {
    expect(needsAnswer("voted", ["pending"])).toBe(true);
    expect(needsAnswer("stitching", ["accepted", "pending"])).toBe(true);
    expect(needsAnswer("proposed", ["pending"])).toBe(false);
    expect(needsAnswer("alive", ["pending"])).toBe(false);
    expect(needsAnswer("voted", ["accepted"])).toBe(false);
    expect(needsAnswer("voted", [])).toBe(false);
  });
});
