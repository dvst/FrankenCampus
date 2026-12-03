import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Requirement 7.4: every animation or transition in the app's CSS sits inside
// `@media (prefers-reduced-motion: no-preference)`. Inside the `reduce` query
// only declarations that switch motion off are allowed. @keyframes blocks are
// definitions, not motion, so they may live anywhere.

const APP_DIR = join(__dirname, "..", "app");

function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(path);
    return entry.name.endsWith(".css") ? [path] : [];
  });
}

type Declaration = { prop: string; value: string; context: string[] };

/** Declarations with the chain of block preludes they sit in. */
function declarations(css: string): Declaration[] {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Declaration[] = [];
  const stack: string[] = [];
  let buffer = "";
  let skipDepth = 0; // > 0 while inside an @keyframes block
  const flush = () => {
    const text = buffer.trim();
    buffer = "";
    const colon = text.indexOf(":");
    if (skipDepth === 0 && colon > 0) {
      out.push({
        prop: text.slice(0, colon).trim().toLowerCase(),
        value: text.slice(colon + 1).trim().toLowerCase(),
        context: [...stack],
      });
    }
  };
  for (const ch of source) {
    if (ch === "{") {
      const prelude = buffer.trim();
      buffer = "";
      if (skipDepth > 0 || /^@(-\w+-)?keyframes\b/.test(prelude)) skipDepth++;
      stack.push(prelude);
    } else if (ch === "}") {
      flush();
      stack.pop();
      if (skipDepth > 0) skipDepth--;
    } else if (ch === ";") {
      flush();
    } else {
      buffer += ch;
    }
  }
  return out;
}

const isMotion = (prop: string) => /^(animation|transition)(-|$)/.test(prop);
const inQuery = (d: Declaration, kind: "no-preference" | "reduce") =>
  d.context.some((p) =>
    new RegExp(`prefers-reduced-motion\\s*:\\s*${kind}`).test(p),
  );
// What the reduce query may say: turn motion off or make it end at once.
const switchesOff = (d: Declaration) =>
  /(^|\s)none(\s|!|$)/.test(d.value) ||
  ["animation-duration", "animation-iteration-count", "transition-duration"].includes(
    d.prop,
  );

describe("motion CSS", () => {
  const files = cssFiles(APP_DIR);

  it("finds the app's stylesheets", () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it("keeps every animation and transition behind no-preference", () => {
    const offenders: string[] = [];
    for (const file of files) {
      for (const d of declarations(readFileSync(file, "utf8"))) {
        if (!isMotion(d.prop)) continue;
        if (inQuery(d, "no-preference")) continue;
        if (inQuery(d, "reduce") && switchesOff(d)) continue;
        if (d.value === "none") continue;
        offenders.push(`${relative(APP_DIR, file)}: ${d.prop}: ${d.value}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("animates the two key moments, and only with no-preference", () => {
    const read = (name: string) =>
      declarations(readFileSync(join(APP_DIR, name), "utf8"));
    const flash = read("globals.css").find(
      (d) => d.prop === "animation" && d.context.at(-1) === ".alive-flash",
    );
    const bounce = read("components/VoteButton.module.css").find(
      (d) => d.prop === "animation" && d.context.at(-1) === ".bounce",
    );
    expect(flash && inQuery(flash, "no-preference")).toBe(true);
    expect(bounce && inQuery(bounce, "no-preference")).toBe(true);
  });

  it("parses nested blocks and skips keyframes", () => {
    const found = declarations(`
      @keyframes k { from { transform: scale(1); } }
      a { transition: color 1s; }
      @media (prefers-reduced-motion: no-preference) { b { animation: k 1s; } }
    `);
    expect(found.map((d) => [d.prop, d.context])).toEqual([
      ["transition", ["a"]],
      ["animation", ["@media (prefers-reduced-motion: no-preference)", "b"]],
    ]);
  });
});
