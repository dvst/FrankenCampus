// Fails if tracked files contain forbidden terms or secret patterns.
// Optional local list of real names: scripts/forbidden-terms.txt (one per line, git-ignored).
import { execSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

const files = execSync("git ls-files", { encoding: "utf8" }).split("\n").filter(Boolean)
  .filter((f) => !f.startsWith("scripts/check-forbidden") && !/\.(png|jpg|ico|woff2?)$/.test(f));
const terms = ["UC3M"];
if (existsSync("scripts/forbidden-terms.txt"))
  terms.push(...readFileSync("scripts/forbidden-terms.txt", "utf8").split("\n").map((s) => s.trim()).filter(Boolean));
const secrets = [/AKIA[0-9A-Z]{16}/, /sk-[A-Za-z0-9]{20,}/, /service_role\s*[:=]\s*["']?ey/i];

let bad = 0;
for (const f of files) {
  let text; try { text = readFileSync(f, "utf8"); } catch { continue; }
  for (const t of terms) if (text.toLowerCase().includes(t.toLowerCase())) { console.log(`TERM  ${f}: ${t}`); bad++; }
  for (const r of secrets) if (r.test(text)) { console.log(`SECRET ${f}: ${r}`); bad++; }
}
console.log(bad ? `FAILED: ${bad} hit(s)` : "OK: nothing forbidden found");
process.exit(bad ? 1 : 0);
