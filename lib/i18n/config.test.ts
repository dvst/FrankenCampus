import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
  LOCALE_COOKIE,
  isLocale,
  localeCookie,
  localeInitScript,
  parseAcceptLanguage,
  pickLocale,
  resolveLocale,
} from "./config";

// Phase 8, requirement 5.2: saved choice, then browser language, then English.

describe("parseAcceptLanguage", () => {
  it("orders tags by q-value", () => {
    expect(parseAcceptLanguage("es-ES,es;q=0.9,en;q=0.8")).toEqual(["es-es", "es", "en"]);
    expect(parseAcceptLanguage("en;q=0.5, es;q=0.9")).toEqual(["es", "en"]);
  });

  it("keeps header order for equal weights", () => {
    expect(parseAcceptLanguage("fr, es, en")).toEqual(["fr", "es", "en"]);
  });

  it("drops q=0, malformed q, wildcards and junk", () => {
    expect(parseAcceptLanguage("es;q=0, en;q=abc, *, ;;, fr;q=0.4")).toEqual(["fr"]);
    expect(parseAcceptLanguage("")).toEqual([]);
    expect(parseAcceptLanguage(null)).toEqual([]);
  });
});

describe("pickLocale", () => {
  it("matches on the primary subtag", () => {
    expect(pickLocale(["fr-fr", "es-mx", "en"])).toBe("es");
    expect(pickLocale(["de", "ja"])).toBeNull();
  });
});

describe("resolveLocale", () => {
  it("lets a valid cookie win over the browser language", () => {
    expect(resolveLocale({ cookie: "en", acceptLanguage: "es-ES,es;q=0.9" })).toBe("en");
    expect(resolveLocale({ cookie: "es", acceptLanguage: "en-US,en;q=0.9" })).toBe("es");
  });

  it("uses Accept-Language with q-values when there is no cookie", () => {
    expect(resolveLocale({ acceptLanguage: "es-ES,es;q=0.9,en;q=0.8" })).toBe("es");
    expect(resolveLocale({ acceptLanguage: "fr-FR,en;q=0.5,es;q=0.7" })).toBe("es");
  });

  it("ignores an invalid cookie", () => {
    expect(resolveLocale({ cookie: "fr", acceptLanguage: "es" })).toBe("es");
    expect(resolveLocale({ cookie: "ES", acceptLanguage: null })).toBe("en");
    expect(resolveLocale({ cookie: "", acceptLanguage: "es" })).toBe("es");
  });

  it("defaults to English for unsupported or missing languages", () => {
    expect(resolveLocale({ acceptLanguage: "de-DE,fr;q=0.8" })).toBe("en");
    expect(resolveLocale({})).toBe("en");
  });
});

describe("isLocale and localeCookie", () => {
  it("accepts only supported locales", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("es")).toBe(true);
    expect(isLocale("es-ES")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it("writes a site-wide cookie, Secure on https", () => {
    expect(localeCookie("es", false)).toBe(
      `${LOCALE_COOKIE}=es; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
    expect(localeCookie("en", true)).toMatch(/; Secure$/);
  });
});

// Requirement 5.5: the pre-paint script applies the same precedence.
describe("localeInitScript", () => {
  function run(cookie: string, languages: string[]): string {
    const documentElement = { lang: "en" };
    runInNewContext(localeInitScript(), {
      document: { cookie, documentElement },
      navigator: { languages, language: languages[0] },
    });
    return documentElement.lang;
  }

  it("uses the cookie, then navigator.languages, then English", () => {
    expect(run(`a=1; ${LOCALE_COOKIE}=es`, ["en-US"])).toBe("es");
    expect(run("", ["fr-FR", "es-MX"])).toBe("es");
    expect(run(`${LOCALE_COOKIE}=xx`, ["de"])).toBe("en");
  });
});
