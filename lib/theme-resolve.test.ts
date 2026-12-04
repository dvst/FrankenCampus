import { describe, expect, it } from "vitest";
import { readStoredTheme, resolveTheme, storeTheme, themeInitScript, THEME_STORAGE_KEY } from "./theme-resolve";
import { THEMES } from "./themes";

describe("resolveTheme (req 6.3-6.4)", () => {
  it("uses a valid saved theme over the colour scheme", () => {
    for (const t of THEMES) {
      expect(resolveTheme(t.id, true)).toBe(t.id);
      expect(resolveTheme(t.id, false)).toBe(t.id);
    }
  });
  it("falls back to the colour scheme on first visit or invalid value", () => {
    expect(resolveTheme(null, true)).toBe("lab-night");
    expect(resolveTheme(null, false)).toBe("ghost-mist");
    expect(resolveTheme("nope", false)).toBe("ghost-mist");
    expect(resolveTheme(42, true)).toBe("lab-night");
  });
});

describe("storage helpers", () => {
  const throwing = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
  it("do not throw when storage is blocked", () => {
    expect(readStoredTheme(throwing)).toBeNull();
    expect(storeTheme("pumpkin", throwing)).toBe(false);
  });
  it("round-trip through a working storage", () => {
    const map = new Map<string, string>();
    const s = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
    expect(storeTheme("dracula", s)).toBe(true);
    expect(readStoredTheme(s)).toBe("dracula");
  });
});

// Runs the generated script against fake globals (req 6.5).
function run(stored: string | null | "throw", prefersDark: boolean | "throw") {
  const root = { dataset: {} as Record<string, string> };
  const fakeDocument = { documentElement: root };
  const fakeWindow = {
    matchMedia: () => {
      if (prefersDark === "throw") throw new Error("no matchMedia");
      return { matches: prefersDark };
    },
  };
  const fakeStorage = {
    getItem: (k: string) => {
      if (stored === "throw") throw new Error("blocked");
      return k === THEME_STORAGE_KEY ? stored : null;
    },
  };
  new Function("document", "window", "localStorage", themeInitScript())(fakeDocument, fakeWindow, fakeStorage);
  return root.dataset.theme;
}

describe("themeInitScript", () => {
  it("applies the saved theme", () => expect(run("slime", false)).toBe("slime"));
  it("follows prefers-color-scheme without a saved theme", () => {
    expect(run(null, true)).toBe("lab-night");
    expect(run(null, false)).toBe("ghost-mist");
    expect(run("bogus", false)).toBe("ghost-mist");
  });
  it("survives blocked storage and missing matchMedia", () => {
    expect(run("throw", false)).toBe("ghost-mist");
    expect(run(null, "throw")).toBe("lab-night");
  });
});
