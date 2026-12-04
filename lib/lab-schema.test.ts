import { describe, expect, it } from "vitest";
import {
  DESCRIPTION_MAX,
  FROM_IDEA_MAX,
  NAME_MAX,
  PROPOSED_TOPIC_MAX,
  ROLE_MAX,
  TWIST_MAX,
} from "./lab";
import {
  FORMATS,
  REASON_MAX,
  matchesSelection,
  toLabOutput,
  tooLiteral,
  validateModelOutput,
  wordOverlap,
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
    twist: "Un giro inesperado.",
    fromYourIdea: "La idea original.",
    contributions: [
      { associationId: "a", role: "Aporta A." },
      { associationId: "b", role: "Aporta B." },
    ],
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
    expect(validateModelOutput({ ...good, title: "t".repeat(NAME_MAX + 1) }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, title: "t".repeat(NAME_MAX) }, ["a", "b"]).ok).toBe(true);
    expect(validateModelOutput({ ...good, summary: "s".repeat(DESCRIPTION_MAX + 1) }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, format: "lecture" }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, topic: 5 }, ["a", "b"]).ok).toBe(false);
  });
  it("rejects the phase 6 keys name, description and associationIds", () => {
    expect(validateModelOutput({ ...good, name: "x" }, ["a", "b"]).ok).toBe(false);
    expect(validateModelOutput({ ...good, associationIds: ["a", "b"] }, ["a", "b"]).ok).toBe(false);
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
      twist: "Court meets launch pad.",
      fromYourIdea: "The law angle.",
      contributions: [
        { associationId: "ad-monstra", role: "Aerospace know-how." },
        { associationId: "iuris-mortis", role: "Legal framing." },
      ],
    };
    expect(toLabOutput(creature, ["iuris-mortis", "ad-monstra"])).toMatchObject({
      ok: true,
      value: { kind: "creature", creature: { title: "Orbit law" } },
    });
    expect(
      toLabOutput(
        { ...creature, contributions: [creature.contributions[0], { associationId: "ghoul", role: "Dup." }] },
        ["ad-monstra", "iuris-mortis"],
      ),
    ).toEqual({ ok: false, reason: "contributions-mismatch" });
  });
});

// Phase 6 additions (requirement 6.3). Fixture ids are the fictional ones
// from data/associations.json.
const SEL = ["ghoul", "fang-finance"] as const;
const creature = {
  rejected: false,
  title: "Linux for traders",
  summary: "A workshop on scripting market data.",
  format: "workshop",
  topic: "shell scripting",
  twist: "Every trade becomes a replayable shell script.",
  fromYourIdea: "Scripting market data.",
  contributions: [
    { associationId: "ghoul", role: "Shares Linux knowledge." },
    { associationId: "fang-finance", role: "Brings market talks." },
  ],
};

describe("matchesSelection", () => {
  it("compares sets and refuses duplicates", () => {
    expect(matchesSelection(["b", "a"], ["a", "b"])).toBe(true);
    expect(matchesSelection(["a", "a", "b"], ["a", "b"])).toBe(false);
    expect(matchesSelection([], ["a"])).toBe(false);
    expect(matchesSelection([], [])).toBe(true);
  });
  it("returns the selection as the creature's associationIds", () => {
    const r = validateModelOutput(creature, SEL);
    expect(r.ok && r.creature.associationIds).toEqual([...SEL]);
  });
});
describe("length boundaries", () => {
  const ok = (patch: object) => validateModelOutput({ ...creature, ...patch }, SEL).ok;
  const roles = (role: string) => SEL.map((associationId) => ({ associationId, role }));

  it("accepts the maximum lengths and rejects one more", () => {
    expect(ok({ title: "t".repeat(NAME_MAX) })).toBe(true);
    expect(ok({ title: "t".repeat(NAME_MAX + 1) })).toBe(false);
    expect(ok({ summary: "s".repeat(DESCRIPTION_MAX) })).toBe(true);
    expect(ok({ summary: "s".repeat(DESCRIPTION_MAX + 1) })).toBe(false);
    expect(ok({ twist: "w".repeat(TWIST_MAX) })).toBe(true);
    expect(ok({ twist: "w".repeat(TWIST_MAX + 1) })).toBe(false);
    expect(ok({ fromYourIdea: "f".repeat(FROM_IDEA_MAX) })).toBe(true);
    expect(ok({ fromYourIdea: "f".repeat(FROM_IDEA_MAX + 1) })).toBe(false);
    expect(TWIST_MAX).toBe(200);
    expect(FROM_IDEA_MAX).toBe(160);
    expect(ok({ topic: "p".repeat(PROPOSED_TOPIC_MAX) })).toBe(true);
    expect(ok({ topic: "p".repeat(PROPOSED_TOPIC_MAX + 1) })).toBe(false);
    expect(NAME_MAX).toBe(60);
    expect(PROPOSED_TOPIC_MAX).toBe(120);
    expect(DESCRIPTION_MAX).toBe(400);
    expect(ROLE_MAX).toBe(160);
    expect(ok({ contributions: roles("r".repeat(ROLE_MAX)) })).toBe(true);
    expect(ok({ contributions: roles("r".repeat(ROLE_MAX + 1)) })).toBe(false);
    expect(ok({ reason: "r".repeat(REASON_MAX) })).toBe(true);
    expect(ok({ reason: "r".repeat(REASON_MAX + 1) })).toBe(false);
  });

  it("rejects empty or whitespace-only text and trims surrounding spaces", () => {
    expect(ok({ title: "" })).toBe(false);
    expect(ok({ summary: "   " })).toBe(false);
    expect(ok({ contributions: roles("  ") })).toBe(false);
    expect(ok({ topic: "\n\t" })).toBe(false);
    const r = validateModelOutput({ ...creature, title: "  Linux for traders  " }, SEL);
    expect(r.ok && r.creature.title).toBe("Linux for traders");
  });

  it("measures length after trimming", () => {
    expect(ok({ title: ` ${"t".repeat(NAME_MAX)} ` })).toBe(true);
  });
});

// Phase 7 (req 2.2, 2.3): contributions must be one entry per selected id.
describe("contributions", () => {
  const withIds = (ids: string[]) =>
    ids.map((associationId) => ({ associationId, role: "Takes part." }));
  const check = (contributions: unknown) =>
    validateModelOutput({ ...creature, contributions }, SEL);

  it("accepts the selected ids in any order and keeps them", () => {
    const r = check(withIds(["fang-finance", "ghoul"]));
    expect(r.ok && r.creature.contributions.map((c) => c.associationId)).toEqual([
      "fang-finance",
      "ghoul",
    ]);
  });

  it.each([
    ["an id outside the selection", ["ghoul", "dead-bate"]],
    ["a duplicated id", ["ghoul", "ghoul"]],
  ])("rejects %s as contributions-mismatch", (_label, ids) => {
    expect(check(withIds(ids))).toEqual({
      ok: false,
      rejected: false,
      reason: "contributions-mismatch",
    });
  });

  it.each([
    ["missing", undefined],
    ["empty", []],
    ["one entry", withIds(["ghoul"])],
    ["three entries", withIds(["ghoul", "fang-finance", "isa"])],
    ["not an array", "ghoul"],
    ["entry with an extra key", [{ associationId: "ghoul", role: "x", extra: 1 }, ...withIds(["fang-finance"])]],
    ["entry without role", [{ associationId: "ghoul" }, ...withIds(["fang-finance"])]],
  ])("rejects %s as a schema error", (_label, value) => {
    const r = check(value);
    expect(r).toMatchObject({ ok: false, rejected: false });
    expect(r.ok === false && r.reason.startsWith("schema:contributions")).toBe(true);
  });
});

describe("wrong types", () => {
  it.each([
    ["rejected as a string", { rejected: "false" }],
    ["rejected as a number", { rejected: 0 }],
    ["rejected null", { rejected: null }],
    ["title number", { title: 42 }],
    ["summary array", { summary: ["a"] }],
    ["twist missing", { twist: undefined }],
    ["fromYourIdea empty", { fromYourIdea: "" }],
    ["format null", { format: null }],
    ["format in another case", { format: "Workshop" }],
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
      twist: 1,
      contributions: "x",
      format: "lecture",
      topic: ["x"],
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

// Phase 7 (req 3.4): tooLiteral.
describe("tooLiteral", () => {
  const idea = "workshop about rocket engines and wind tunnels for first year students";
  it("measures Jaccard overlap of lowercased word sets (length > 3)", () => {
    expect(wordOverlap("Rocket ENGINES", "rocket engines")).toBe(1);
    expect(wordOverlap("rocket engines", "market scripts")).toBe(0);
    // {rocket, engines} vs {rocket, fuel}: 1 shared of 3.
    expect(wordOverlap("rocket engines", "rocket fuel")).toBeCloseTo(1 / 3);
    // Short words (<= 3 letters) are ignored; nothing left means 0.
    expect(wordOverlap("a to of", "a to of")).toBe(0);
  });
  it("flags a copy of the idea and accepts a reworked one", () => {
    expect(tooLiteral(idea, idea)).toBe(true);
    expect(tooLiteral(idea, "Workshop about rocket engines and wind tunnels")).toBe(false); // 6/9 shared
    expect(tooLiteral(idea, "Mission control for a paper rocket newsroom")).toBe(false);
  });
  it("uses a strict > 0.8 threshold", () => {
    // 4 shared of 5 total words = 0.8: accepted. 5 of 5 = 1: rejected.
    expect(tooLiteral("alpha bravo charlie delta", "alpha bravo charlie delta echo")).toBe(false);
    expect(tooLiteral("alpha bravo charlie delta", "alpha bravo charlie delta")).toBe(true);
  });
  it("makes validateModelOutput fail with too-literal only when an idea is given", () => {
    const copy = { ...creature, title: "Linux traders", summary: "Scripting market data workshop" };
    const idea2 = "Linux traders scripting market data workshop";
    expect(validateModelOutput(copy, SEL).ok).toBe(true);
    expect(validateModelOutput(copy, SEL, idea2)).toEqual({
      ok: false,
      rejected: false,
      reason: "too-literal",
    });
    expect(toLabOutput(copy, SEL, idea2)).toEqual({ ok: false, reason: "too-literal" });
    expect(validateModelOutput(creature, SEL, "A rocket newsroom for aerospace students").ok).toBe(true);
  });
  it("does not apply the check to a refusal", () => {
    expect(toLabOutput({ rejected: true, reason: "no" }, SEL, "anything").ok).toBe(true);
  });
});
