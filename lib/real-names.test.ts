import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import associations from "../data/associations.json";
import example from "../data/association-real-names.example.json";
import type { Association } from "./types";

const root = process.cwd();
const localPath = join(root, "data", "association-real-names.local.json");
const A = associations as Association[];

describe("association real names", () => {
  it("example file has one placeholder per association", () => {
    expect(Object.keys(example).sort()).toEqual(A.map((a) => a.id).sort());
    expect(Object.values(example).every((v) => v === "REAL NAME HERE")).toBe(true);
  });

  it.skipIf(!existsSync(localPath))("no tracked file contains a real name", () => {
    const local = JSON.parse(readFileSync(localPath, "utf8")) as Record<string, string>;
    // A real name that is also a word in a fictional display name (same initials) cannot be checked.
    const fictionalWords = new Set(A.flatMap((a) => a.displayName.toLowerCase().split(/[^\p{L}\p{N}]+/u)));
    // Whole-word, case-insensitive match, so short names do not hit inside other words.
    const esc = (n: string) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = Object.values(local)
      .filter((n) => n && !fictionalWords.has(n.toLowerCase()))
      .map((n) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(n)}(?![\\p{L}\\p{N}])`, "iu"));
    const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
      cwd: root,
      encoding: "utf8",
    })
      .split("\0")
      .filter((f) => f && existsSync(join(root, f)));
    const hits: string[] = [];
    for (const file of files) {
      const buf = readFileSync(join(root, file));
      if (buf.includes(0)) continue;
      const text = buf.toString("utf8");
      for (const [i, re] of patterns.entries()) {
        if (re.test(text)) hits.push(`${file} (name #${i + 1})`); // never print the name
      }
    }
    expect(hits).toEqual([]);
  });
});
