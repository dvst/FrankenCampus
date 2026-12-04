import { describe, expect, it } from "vitest";
import { interpolate, lookup, translatorFrom, type MessageKey } from "./format";
import { DICTIONARIES, createT, mergeMessages, messagesFor } from "./translate";

// Phase 8, requirement 5: t() with nested keys, {name} placeholders and an
// English fallback for keys missing in Spanish.

describe("lookup", () => {
  const tree = { a: { b: "deep" }, top: "flat" };

  it("follows dot paths", () => {
    expect(lookup(tree, "a.b")).toBe("deep");
    expect(lookup(tree, "top")).toBe("flat");
  });

  it("returns undefined for missing paths and for branches", () => {
    expect(lookup(tree, "a.c")).toBeUndefined();
    expect(lookup(tree, "a")).toBeUndefined();
    expect(lookup(tree, "top.x")).toBeUndefined();
    expect(lookup(tree, "constructor")).toBeUndefined();
  });
});

describe("interpolate", () => {
  it("replaces known placeholders and keeps unknown ones", () => {
    expect(interpolate("Hi {name}, {n} left", { name: "Alex", n: 3 })).toBe("Hi Alex, 3 left");
    expect(interpolate("Hi {name}", {})).toBe("Hi {name}");
    expect(interpolate("Hi {name}")).toBe("Hi {name}");
  });
});

describe("createT", () => {
  const dictionaries = {
    en: { greet: { hello: "Hello {name}" }, onlyEn: "English only" },
    es: { greet: { hello: "Hola {name}" } },
  };

  it("translates nested keys with interpolation", () => {
    const t = createT("es", dictionaries);
    expect(t("greet.hello" as MessageKey, { name: "Alex" })).toBe("Hola Alex");
  });

  it("falls back to English, then to the key", () => {
    const t = createT("es", dictionaries);
    expect(t("onlyEn" as MessageKey)).toBe("English only");
    expect(t("nowhere.at.all" as MessageKey)).toBe("nowhere.at.all");
  });

  it("uses the real dictionaries", () => {
    expect(createT("en")("nav.creatures")).toBe("Creatures");
    expect(createT("es")("nav.creatures")).toBe("Criaturas");
  });
});

describe("mergeMessages and the client translator", () => {
  it("lays Spanish over English and keeps English for gaps", () => {
    const merged = mergeMessages({ a: "A", b: { c: "C", d: "D" } }, { b: { c: "Ce" } });
    expect(merged).toEqual({ a: "A", b: { c: "Ce", d: "D" } });
    const t = translatorFrom(merged);
    expect(t("b.c" as MessageKey)).toBe("Ce");
    expect(t("b.d" as MessageKey)).toBe("D");
    expect(t("b.x" as MessageKey)).toBe("b.x");
  });

  it("sends the English file as is and a full Spanish dictionary", () => {
    expect(messagesFor("en")).toBe(DICTIONARIES.en);
    expect(translatorFrom(messagesFor("es"))("nav.lab")).toBe("Laboratorio");
  });
});
