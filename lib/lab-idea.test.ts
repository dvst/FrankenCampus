import { describe, expect, it } from "vitest";
import { checkSuggestInput, IDEA_MAX, resolveLabDegree, validateIdea } from "./lab-idea";

// Phase 8, requirement 9.1 and 9.2: the idea box and the degree of the lab.

describe("validateIdea", () => {
  it.each([
    ["empty", ""],
    ["whitespace only", "   \n\t  "],
    ["not a string", 42],
    ["missing", undefined],
  ])("refuses a %s idea", (_label, value) => {
    expect(validateIdea(value)).toEqual({ ok: false, code: "idea_empty" });
  });

  it("accepts exactly 280 characters", () => {
    const idea = "a".repeat(IDEA_MAX);
    expect(validateIdea(idea)).toEqual({ ok: true, idea });
  });

  it("refuses 281 characters", () => {
    expect(validateIdea("a".repeat(IDEA_MAX + 1))).toEqual({
      ok: false,
      code: "idea_too_long",
    });
  });

  it("trims before counting", () => {
    const idea = "b".repeat(IDEA_MAX);
    expect(validateIdea(`  ${idea}\n`)).toEqual({ ok: true, idea });
  });

  it("keeps the Phase 7 rule against links", () => {
    expect(validateIdea("see www.example.com")).toEqual({
      ok: false,
      code: "idea_has_url",
    });
  });
});

describe("resolveLabDegree", () => {
  const student = { kind: "student" as const, degreeId: "law" };

  it("takes the degree from a student persona and ignores the client", () => {
    for (const client of ["computer-engineering", "", undefined, 7, "law"]) {
      expect(resolveLabDegree(student, client)).toEqual({
        degreeId: "law",
        fromPersona: true,
      });
    }
  });

  it("uses the client's choice for a plain student or an author", () => {
    expect(resolveLabDegree({ kind: "student" }, "law")).toEqual({
      degreeId: "law",
      fromPersona: false,
    });
    expect(resolveLabDegree({ kind: "author" }, "law")).toEqual({
      degreeId: "law",
      fromPersona: false,
    });
    expect(resolveLabDegree(null, "law").degreeId).toBe("law");
  });

  it("has no degree when neither the persona nor the client gives one", () => {
    expect(resolveLabDegree({ kind: "student" }, "  ")).toEqual({
      degreeId: null,
      fromPersona: false,
    });
    expect(resolveLabDegree({ kind: "author" }, 3).degreeId).toBeNull();
  });
});

describe("checkSuggestInput", () => {
  const known = (id: string) => ["law", "computer-engineering"].includes(id);

  it("returns the trimmed idea and the persona's degree", () => {
    expect(
      checkSuggestInput(
        { idea: "  mock trials  ", degreeId: "computer-engineering" },
        { kind: "student", degreeId: "law" },
        known,
      ),
    ).toEqual({ ok: true, idea: "mock trials", degreeId: "law", fromPersona: true });
  });

  it("checks the idea before the degree", () => {
    expect(checkSuggestInput({ idea: " " }, null, known)).toMatchObject({
      ok: false,
      code: "idea_empty",
    });
  });

  it("asks for a degree when there is none, or it is unknown", () => {
    expect(checkSuggestInput({ idea: "x" }, { kind: "student" }, known)).toMatchObject({
      ok: false,
      code: "degree_required",
    });
    expect(
      checkSuggestInput({ idea: "x", degreeId: "astrology" }, { kind: "author" }, known),
    ).toMatchObject({ ok: false, code: "degree_required" });
  });

  it("refuses input that is not an object", () => {
    expect(checkSuggestInput("idea", null, known)).toMatchObject({
      ok: false,
      code: "idea_empty",
    });
  });
});
