import { describe, expect, it } from "vitest";
import { SUMMARY_MAX, TITLE_MAX, TOPIC_MAX } from "./lab";
import {
  FORMATS,
  REASON_MAX,
  matchesSelection,
  toLabOutput,
  validateModelOutput,
} from "./lab-schema";

// Moved from lib/lab.test.ts with the phase 6 schema: `rejected` is required.
describe("validateModelOutput", () => {
  const good = {
    rejected: false,
    status: "ok",
    title: "Taller de algo",
    summary: "Un resumen corto.",
    format: "workshop",
    topic: "derivadas",
    associationIds: ["b", "a"],
  };
  it("accepts a valid output with ids in any order", () => {
    const r = validateModelOutput(good, ["a", "b"]);
    expect(r.ok).toBe(true);
  });
  it("reports a model rejection with its reason", () => {
    expect(validateModelOutput({ rejected: true, reason: "off-topic" }, ["a", "b"])).toEqual({
      ok: false,
      rejected: true,
      reason: "off-topic",
    });
  });
  it("treats rejected: true as a refusal even with otherwise valid fields", () => {
    const r = validateModelOutput({ ...good, rejected: true, reason: "nope" }, ["a", "b"]);
    expect(r).toEqual({ ok: false, rejected: true, reason: "nope" });
  });
  it("requires the rejected boolean", () => {
    const { rejected: _omit, ...noFlag } = good;
    void _omit;
    expect(validateModelOutput(noFlag, ["a", "b"])).toMatchObject({ ok: false, rejected: false });
    expect(validateModelOutput({ status: "rejected", reason: "x" }, ["a"])).toMatchObject({
      ok: false,
      rejected: false,
    });
  });
  it("rejects non-objects, bad status and unknown keys", () => {
    expect(validateModelOutput(null, ["a"]).ok).toBe(false);
    expect(validateModelOutput([], ["a"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, status: "maybe" }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, extra: 1 }, ["a", "b"]).ok).toBe(false);
  });
  it("enforces title, summary and format limits", () => {
    expect(validateModelOutput({ ...good, title: "t".repeat(81) }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, title: "t".repeat(80) }, ["a", "b"]).ok).toBe(true);
    expect(validateModelOutput({ ...good, summary: "s".repeat(401) }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, format: "lecture" }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, topic: 5 }, ["a", "b"]).ok).toBe(false);
  });
  it("requires associationIds to equal the selection", () => {
    expect(validateModelOutput({ ...good, associationIds: ["a"] }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, associationIds: ["a", "b", "c"] }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, associationIds: ["a", "c"] }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, associationIds: ["a", "a"] }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, associationIds: "a" }, ["a", "b"]).ok).toBe(false);
  });
});

describe("toLabOutput", () => {
  it("treats a refusal as a valid answer, so it does not trigger a retry", () => {
    expect(toLabOutput({ rejected: true, reason: "" }, ["a", "b"])).toEqual({
      ok: true,
      value: { kind: "rejected", reason: "rejected" },
    });
  });
  it("maps a creature and an invalid output", () => {
    const creature = {
      rejected: false,
      title: "Orbit law",
      summary: "Short.",
      format: "talk",
      topic: "space law",
      associationIds: ["ad-monstra", "iuris-mortis"],
    };
    expect(toLabOutput(creature, ["iuris-mortis", "ad-monstra"])).toMatchObject({
      ok: true,
      value: { kind: "creature", creature: { title: "Orbit law" } },
    });
    expect(toLabOutput({ ...creature, associationIds: ["ad-monstra"] }, ["ad-monstra", "iuris-mortis"])).toEqual({
      ok: false,
      reason: "association-mismatch",
    });
  });
});

// Phase 6 additions (requirement 6.3). Fixture ids are the fictional ones
// from data/associations.json.
const SEL = ["ghoul", "ai-scream", "fang-finance"] as const;
const creature = {
  rejected: false,
  title: "Linux for traders",
  summary: "A workshop on scripting market data.",
  format: "workshop",
  topic: "shell scripting",
  associationIds: [...SEL],
};

describe("associationIds must equal the selection", () => {
  it("accepts the same set in any order (order is not significant)", () => {
    const shuffled = { ...creature, associationIds: ["fang-finance", "ghoul", "ai-scream"] };
    const r = validateModelOutput(shuffled, SEL);
    expect(r.ok).toBe(true);
    // The model's order is kept as returned.
    if (r.ok) expect(r.creature.associationIds).toEqual(["fang-finance", "ghoul", "ai-scream"]);
  });

  it.each([
    ["missing id", ["ghoul", "ai-scream"]],
    ["extra id", [...SEL, "dead-bate"]],
    ["swapped id", ["ghoul", "ai-scream", "dead-bate"]],
    ["duplicate covering the set", ["ghoul", "ai-scream", "fang-finance", "ghoul"]],
    ["duplicate replacing an id", ["ghoul", "ghoul", "ai-scream"]],
    ["empty", []],
    ["different case", ["GHOUL", "ai-scream", "fang-finance"]],
  ])("rejects %s", (_label, ids) => {
    expect(validateModelOutput({ ...creature, associationIds: ids }, SEL)).toEqual({
      ok: false,
      rejected: false,
      reason: "association-mismatch",
    });
  });

  it("rejects non-string ids as a schema error", () => {
    const r = validateModelOutput({ ...creature, associationIds: [1, 2, 3] }, SEL);
    expect(r).toMatchObject({ ok: false, rejected: false });
    expect(r.ok === false && r.reason.startsWith("schema:associationIds")).toBe(true);
  });

  it("matchesSelection compares sets and refuses duplicates", () => {
    expect(matchesSelection(["b", "a"], ["a", "b"])).toBe(true);
    expect(matchesSelection(["a", "a", "b"], ["a", "b"])).toBe(false);
    expect(matchesSelection([], ["a"])).toBe(false);
    // An empty selection never reaches the model (validateSelection needs 2 or 3).
    expect(matchesSelection([], [])).toBe(true);
  });
});

describe("length boundaries", () => {
  const ok = (patch: object) => validateModelOutput({ ...creature, ...patch }, SEL).ok;

  it("accepts the maximum lengths and rejects one more", () => {
    expect(ok({ title: "t".repeat(TITLE_MAX) })).toBe(true);
    expect(ok({ title: "t".repeat(TITLE_MAX + 1) })).toBe(false);
    expect(ok({ summary: "s".repeat(SUMMARY_MAX) })).toBe(true);
    expect(ok({ summary: "s".repeat(SUMMARY_MAX + 1) })).toBe(false);
    expect(ok({ topic: "p".repeat(TOPIC_MAX) })).toBe(true);
    expect(ok({ topic: "p".repeat(TOPIC_MAX + 1) })).toBe(false);
    expect(ok({ reason: "r".repeat(REASON_MAX) })).toBe(true);
    expect(ok({ reason: "r".repeat(REASON_MAX + 1) })).toBe(false);
  });

  it("rejects empty or whitespace-only text and trims surrounding spaces", () => {
    expect(ok({ title: "" })).toBe(false);
    expect(ok({ summary: "   " })).toBe(false);
    expect(ok({ topic: "\n\t" })).toBe(false);
    const r = validateModelOutput({ ...creature, title: "  Linux for traders  " }, SEL);
    expect(r.ok && r.creature.title).toBe("Linux for traders");
  });

  it("measures length after trimming", () => {
    expect(ok({ title: ` ${"t".repeat(TITLE_MAX)} ` })).toBe(true);
  });
});

describe("wrong types", () => {
  it.each([
    ["rejected as a string", { rejected: "false" }],
    ["rejected as a number", { rejected: 0 }],
    ["rejected null", { rejected: null }],
    ["title number", { title: 42 }],
    ["summary array", { summary: ["a"] }],
    ["format null", { format: null }],
    ["format in another case", { format: "Workshop" }],
    ["associationIds object", { associationIds: { 0: "ghoul" } }],
    ["reason number on a creature", { reason: 1 }],
    ["status rejected on a creature", { status: "rejected" }],
  ])("rejects %s", (_label, patch) => {
    expect(validateModelOutput({ ...creature, ...patch }, SEL)).toMatchObject({
      ok: false,
      rejected: false,
    });
  });

  it("accepts every allowed format", () => {
    for (const format of FORMATS) {
      expect(validateModelOutput({ ...creature, format }, SEL).ok).toBe(true);
    }
  });
});

describe("rejected: true", () => {
  it("is a refusal whatever the other known fields hold", () => {
    const messy = {
      rejected: true,
      status: "ok",
      reason: "  Off-topic request  ",
      title: 5,
      summary: null,
      format: "lecture",
      topic: ["x"],
      associationIds: "dead-bate",
    };
    expect(validateModelOutput(messy, SEL)).toEqual({
      ok: false,
      rejected: true,
      reason: "Off-topic request",
    });
  });

  it("uses a default reason when it is missing or not a string, and caps it", () => {
    expect(validateModelOutput({ rejected: true }, SEL)).toEqual({
      ok: false,
      rejected: true,
      reason: "rejected",
    });
    expect(validateModelOutput({ rejected: true, reason: 7 }, SEL)).toMatchObject({
      reason: "rejected",
    });
    const long = validateModelOutput({ rejected: true, reason: "r".repeat(REASON_MAX + 50) }, SEL);
    expect(long.ok === false && long.reason.length).toBe(REASON_MAX);
  });

  it("still rejects unknown keys and an unknown status", () => {
    expect(validateModelOutput({ rejected: true, extra: 1 }, SEL)).toMatchObject({
      ok: false,
      rejected: false,
    });
    expect(validateModelOutput({ rejected: true, status: "maybe" }, SEL)).toMatchObject({
      ok: false,
      rejected: false,
    });
  });
});
