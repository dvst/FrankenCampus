// Fails if tracked (or new, not ignored) files contain a forbidden name or a secret pattern.
//
// Forbidden names come from an out-of-band source, never from the repository:
//   1. scripts/forbidden-terms.txt (git-ignored, one term per line, "#" starts a comment), or
//   2. the FORBIDDEN_TERMS environment variable (one term per line), e.g. a CI secret.
// If neither source is supplied the script exits with code 2.
//
// Hits are reported by file and term number only, so real names never reach logs.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const TERMS_FILE = "scripts/forbidden-terms.txt";
// Built by concatenation so this file can scan itself without excluding itself.
const ALWAYS_FORBIDDEN = ["UC" + "3M"];

function parseTerms(text) {
  return text
    .split(/\r?\n/)
    .map((s) => s.replace(/#.*$/, "").trim())
    .filter(Boolean);
}

const sources = [];
const supplied = [];
if (existsSync(TERMS_FILE)) {
  supplied.push(...parseTerms(readFileSync(TERMS_FILE, "utf8")));
  sources.push(TERMS_FILE);
}
if (process.env.FORBIDDEN_TERMS?.trim()) {
  supplied.push(...parseTerms(process.env.FORBIDDEN_TERMS));
  sources.push("FORBIDDEN_TERMS");
}
if (sources.length === 0 || supplied.length === 0) {
  console.error(
    `FAILED: no forbidden terms supplied. Create ${TERMS_FILE} (git-ignored, one term per line) ` +
      "or set FORBIDDEN_TERMS.",
  );
  process.exit(2);
}

// A term that is exactly a word of a fictional association name, initials or id cannot be told
// apart from the fictional name, so it is skipped (and counted) instead of failing every file.
const associations = JSON.parse(readFileSync("data/associations.json", "utf8"));
const fictionalWords = new Set(
  associations.flatMap((a) =>
    [a.id, a.initials, ...a.name.split(/[^\p{L}\p{N}]+/u), ...a.id.split("-")]
      .filter(Boolean)
      .map((w) => w.toLowerCase()),
  ),
);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Whole-word, case-insensitive match, so short terms do not hit inside other words.
const wordRe = (t) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(t)}(?![\\p{L}\\p{N}])`, "iu");

const userTerms = [...new Set(supplied.map((t) => t.toLowerCase()))];
const skipped = userTerms.filter((t) => fictionalWords.has(t)).length;
const terms = [
  // Substring match (stricter): this term never appears inside a legit word.
  ...ALWAYS_FORBIDDEN.map((t) => ({ label: t, re: new RegExp(escape(t), "i") })),
  ...userTerms
    .filter((t) => !fictionalWords.has(t))
    .map((t, i) => ({ label: `term #${i + 1}`, re: wordRe(t) })),
];

const secrets = [
  { label: "AWS access key id", re: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { label: "AWS secret access key", re: /aws_secret_access_key\s*[:=]\s*["']?[A-Za-z0-9/+=]{40}/i },
  { label: "sk- API key", re: /\bsk-[A-Za-z0-9_-]{20,}/ },
  { label: "Supabase service_role key", re: /service_role(_key)?["']?\s*[:=]\s*["']?eyJ/i },
  { label: "private key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];

const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
  encoding: "utf8",
})
  .split("\0")
  .filter((f) => f && existsSync(f));

let bad = 0;
for (const f of files) {
  let buf;
  try {
    buf = readFileSync(f);
  } catch {
    continue;
  }
  if (buf.includes(0)) continue; // binary
  const text = buf.toString("utf8");
  for (const { label, re } of terms) if (re.test(text)) { console.log(`TERM   ${f}: ${label}`); bad++; }
  for (const { label, re } of secrets) if (re.test(text)) { console.log(`SECRET ${f}: ${label}`); bad++; }
}

console.log(
  `Scanned ${files.length} file(s) with ${terms.length} term(s) from ${sources.join(" + ")}` +
    (skipped ? `; ${skipped} term(s) skipped because they match a fictional name` : "") +
    ".",
);
console.log(bad ? `FAILED: ${bad} hit(s)` : "OK: nothing forbidden found");
process.exit(bad ? 1 : 0);
