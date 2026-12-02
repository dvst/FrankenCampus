import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { celebrationContent, credits } from "./credits.config";
import { canAnimate } from "./credits-animation";
import { claimOnce, resetOnceMemory } from "./once-per-session";

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (["node_modules", ".next", ".git", ".kiro"].includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|css)$/.test(name)) out.push(p);
  }
  return out;
}

describe("credits config", () => {
  it("uses absolute https URLs and only the allowed networks", () => {
    const urls = [credits.author.url, ...credits.links.map((l) => l.url)];
    for (const u of urls) expect(new URL(u).protocol).toBe("https:");
    expect(credits.links.map((l) => l.id)).toEqual([
      "linkedin",
      "builder",
      "github",
    ]);
    expect(urls.join(" ")).not.toMatch(/twitter|x\.com|instagram|youtube/);
  });

  it("is used by every celebration link", () => {
    const ids = credits.links.map((l) => l.id) as string[];
    for (const c of Object.values(celebrationContent)) {
      expect(ids).toContain(c.linkId);
    }
  });

  it("is the only place that hard-codes the URLs", () => {
    const root = join(__dirname, "..");
    const offenders = walk(root).filter(
      (f) =>
        !f.endsWith("credits.config.ts") &&
        !f.endsWith("credits.test.ts") &&
        /linkedin\.com\/in\/javierperezp|builder\.aws\.com\/community|dvst\/FrankenCampus/.test(
          readFileSync(f, "utf8"),
        ),
    );
    expect(offenders).toEqual([]);
  });

  it("timing matches the requirements", () => {
    expect(credits.animationIntervalMs).toBe(60_000);
    expect(credits.animationDurationMs).toBe(2_000);
  });
});

describe("canAnimate", () => {
  const base = {
    cardOpened: false,
    reducedMotion: false,
    tabHidden: false,
    textFieldFocused: false,
  };
  it("runs when nothing blocks it", () => {
    expect(canAnimate(base)).toBe(true);
  });
  it.each(["cardOpened", "reducedMotion", "tabHidden", "textFieldFocused"])(
    "does not run when %s",
    (k) => {
      expect(canAnimate({ ...base, [k]: true })).toBe(false);
    },
  );
});

describe("claimOnce", () => {
  it("allows the first claim and blocks the second (memory fallback)", () => {
    resetOnceMemory();
    expect(claimOnce("c", null)).toBe(true);
    expect(claimOnce("c", null)).toBe(false);
  });
  it("uses storage when available", () => {
    const data = new Map<string, string>();
    const store = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
    expect(claimOnce("s", store)).toBe(true);
    expect(claimOnce("s", store)).toBe(false);
  });
  it("falls back to memory when storage throws", () => {
    resetOnceMemory();
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(claimOnce("t", broken)).toBe(true);
    expect(claimOnce("t", broken)).toBe(false);
  });
});
