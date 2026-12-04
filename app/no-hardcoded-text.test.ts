import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Phase 8, requirement 5.1: every user-facing string comes from
// messages/en.json and messages/es.json. This scan fails when a component or
// page under app/ puts English words straight into JSX text or into a
// user-facing attribute (aria-label, title, placeholder, alt). It is a
// heuristic on the source text, so it is fast and deterministic; dynamic text
// ({t("...")}, data fields) is never flagged.

const APP_DIR = join(process.cwd(), "app");

/** Words that are the same in every language. */
const ALLOWED = new Set(["FrankenCampus", "404"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) && name !== "test-i18n.tsx"
      ? [path]
      : [];
  });
}

/** Source without comments, so commented examples are not flagged. */
function stripComments(source: string): string {
  return source
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

/** Text between a JSX tag end and the next tag or expression: `>Hello<`, `>Hello {`. */
function jsxText(source: string): string[] {
  const found: string[] = [];
  for (const match of source.matchAll(/>([^<>{}]*)(?=<|\{)/g)) {
    const text = match[1].trim();
    // Code between `>` and `<` (generics, comparisons) has operators in it.
    if (!text || /[=;()&|?`[\]]/.test(text) || text.startsWith("//")) continue;
    if (/[A-Za-z]{2,}/.test(text) && !ALLOWED.has(text)) found.push(text);
  }
  return found;
}

/** Literal user-facing attributes: aria-label="Menu", title="…", placeholder, alt. */
function literalAttributes(source: string): string[] {
  return [...source.matchAll(/\b(aria-label|title|placeholder|alt)="([^"]*)"/g)]
    .map((m) => `${m[1]}="${m[2]}"`)
    .filter((attr) => /[A-Za-z]{2,}/.test(attr.split("=")[1]) && !ALLOWED.has(attr.split('"')[1]));
}

/** Capitalised English literals picked by a ternary or a fallback: `? "Voted" : "Vote"`. */
function fallbackLiterals(source: string): string[] {
  return [...source.matchAll(/(?:\?|:|\?\?|\|\|)\s*"([A-Z][a-z][^"]*)"/g)]
    .map((m) => m[1])
    .filter((text) => !ALLOWED.has(text));
}

describe("no hard-coded user-facing English in app/**/*.tsx", () => {
  const files = sourceFiles(APP_DIR);

  it("finds the components to scan", () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it("keeps JSX text and user-facing attributes in the dictionaries", () => {
    const problems: string[] = [];
    for (const file of files) {
      const source = stripComments(readFileSync(file, "utf8"));
      for (const text of [
        ...jsxText(source),
        ...literalAttributes(source),
        ...fallbackLiterals(source),
      ]) {
        problems.push(`${relative(process.cwd(), file)}: ${text}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("flags the patterns it is meant to catch", () => {
    expect(jsxText("<p>Hello there</p>")).toEqual(["Hello there"]);
    expect(jsxText("<p>{t(\"a.b\")}</p><h1>FrankenCampus</h1>")).toEqual([]);
    expect(literalAttributes('<nav aria-label="Main">')).toEqual(['aria-label="Main"']);
    expect(literalAttributes("<nav aria-label={t(\"nav.main\")}>")).toEqual([]);
    expect(fallbackLiterals('{voted ? "Voted" : "Vote"}')).toEqual(["Voted", "Vote"]);
    expect(fallbackLiterals('{active ? "page" : undefined}')).toEqual([]);
  });
});
