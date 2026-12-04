import { describe, expect, it } from "vitest";
import {
  containsBlockedWord,
  hasTopic,
  validateSelection,
  validateTopic,
} from "./lab";

describe("containsBlockedWord", () => {
  it("matches Spanish and English words, ignoring case and accents", () => {
    expect(containsBlockedWord("Eres un GILIPOLLAS")).toBe(true);
    expect(containsBlockedWord("what the Fuck!")).toBe(true);
    expect(containsBlockedWord("qué cabrón", ["cabrón"])).toBe(true);
  });
  it("does not match inside other words", () => {
    expect(containsBlockedWord("a class on grape harvest")).toBe(false);
    expect(containsBlockedWord("taller de robótica")).toBe(false);
  });
  it("uses the given list", () => {
    expect(containsBlockedWord("hello foo", ["foo"])).toBe(true);
    expect(containsBlockedWord("fuck", ["foo"])).toBe(false);
  });
});

describe("validateTopic", () => {
  it("accepts a normal topic and the 1/280 boundaries", () => {
    expect(validateTopic("Practicar derivadas")).toEqual({ ok: true });
    expect(validateTopic("a").ok).toBe(true);
    expect(validateTopic("a".repeat(280)).ok).toBe(true);
  });
  it("rejects empty, whitespace-only and too long", () => {
    expect(validateTopic("")).toEqual({ ok: false, reason: "topic-empty" });
    expect(validateTopic("   \n\t ")).toEqual({ ok: false, reason: "topic-empty" });
    expect(validateTopic("a".repeat(281))).toEqual({ ok: false, reason: "topic-too-long" });
  });
  it("hasTopic requires a non-blank string", () => {
    expect(hasTopic("x")).toBe(true);
    expect(hasTopic("  ")).toBe(false);
    expect(hasTopic(undefined)).toBe(false);
    expect(hasTopic(42)).toBe(false);
  });
  it("rejects URLs", () => {
    expect(validateTopic("mira https://example.org para ideas").ok).toBe(false);
    expect(validateTopic("visita www.ejemplo.es hoy mismo").ok).toBe(false);
    expect(validateTopic("ver ejemplo.com para detalles").ok).toBe(false);
  });
});

describe("validateSelection", () => {
  const matchable = ["a", "b", "c", "d"];
  it("accepts exactly 2 distinct matchable ids", () => {
    expect(validateSelection(["a", "b"], matchable).ok).toBe(true);
  });
  it("rejects wrong sizes", () => {
    expect(validateSelection(["a"], matchable).ok).toBe(false);
    expect(validateSelection(["a", "b", "c"], matchable).ok).toBe(false);
    expect(validateSelection([], matchable).ok).toBe(false);
  });
  it("rejects wrong-length lists even when they hold duplicates", () => {
    expect(validateSelection(["a", "a", "b"], matchable)).toEqual({ ok: false, reason: "selection-size" });
    expect(validateSelection(["a", "a", "a"], matchable)).toEqual({ ok: false, reason: "selection-size" });
    expect(validateSelection(["a"], matchable)).toEqual({ ok: false, reason: "selection-size" });
    expect(validateSelection(["a", "b", "c", "d"], matchable)).toEqual({ ok: false, reason: "selection-size" });
  });
  it("rejects duplicates and non-matchable or missing ids", () => {
    expect(validateSelection(["a", "a"], matchable)).toEqual({ ok: false, reason: "selection-duplicate" });
    expect(validateSelection(["a", "zzz"], matchable)).toEqual({ ok: false, reason: "selection-not-matchable" });
  });
});
