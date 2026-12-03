import { describe, expect, it } from "vitest";
import {
  containsBlockedWord,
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
  it("accepts a normal topic and the 10/300 boundaries", () => {
    expect(validateTopic("Practicar derivadas")).toEqual({ ok: true });
    expect(validateTopic("a".repeat(10)).ok).toBe(true);
    expect(validateTopic("a".repeat(300)).ok).toBe(true);
  });
  it("rejects too short and too long", () => {
    expect(validateTopic("a".repeat(9))).toEqual({ ok: false, reason: "topic-too-short" });
    expect(validateTopic("a".repeat(301))).toEqual({ ok: false, reason: "topic-too-long" });
  });
  it("rejects URLs", () => {
    expect(validateTopic("mira https://example.org para ideas").ok).toBe(false);
    expect(validateTopic("visita www.ejemplo.es hoy mismo").ok).toBe(false);
    expect(validateTopic("ver ejemplo.com para detalles").ok).toBe(false);
  });
});

describe("validateSelection", () => {
  const matchable = ["a", "b", "c", "d"];
  it("accepts 2 or 3 distinct matchable ids", () => {
    expect(validateSelection(["a", "b"], matchable).ok).toBe(true);
    expect(validateSelection(["a", "b", "c"], matchable).ok).toBe(true);
  });
  it("rejects wrong sizes", () => {
    expect(validateSelection(["a"], matchable).ok).toBe(false);
    expect(validateSelection(["a", "b", "c", "d"], matchable).ok).toBe(false);
  });
  it("rejects duplicates and non-matchable or missing ids", () => {
    expect(validateSelection(["a", "a"], matchable)).toEqual({ ok: false, reason: "selection-duplicate" });
    expect(validateSelection(["a", "zzz"], matchable)).toEqual({ ok: false, reason: "selection-not-matchable" });
  });
});
