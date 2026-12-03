// Measures page timings for docs/perf-notes.md (requirement 1.10).
//
// Usage:
//   npm run build && npx next start > /tmp/fc-server.log 2>&1 &
//   node scripts/perf-measure.mjs [baseUrl] [serverLog]
//
// For each page it makes one cold request and RUNS warm ones, sequentially,
// and reports TTFB and the time until the streamed HTML is complete (all
// Suspense content sent). With a server log, it also counts the Supabase
// requests that lib/timing.ts logged for each page request and sums their ms.
import { existsSync, readFileSync, statSync } from "node:fs";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const log = process.argv[3];
const RUNS = 5;

const pages = {
  home: "/",
  "creatures list": "/degrees/computer-engineering",
  "creature detail": "/creatures/otter-sql-clinic",
  lab: "/lab",
};

const logSize = () => (log && existsSync(log) ? statSync(log).size : 0);

// Supabase timing lines written to the server log since byte `from`.
function supabaseLines(from) {
  if (!log || !existsSync(log)) return [];
  return readFileSync(log).subarray(from).toString("utf8").split("\n")
    .flatMap((line) => {
      try {
        const e = JSON.parse(line);
        return e.event === "timing" ? [e] : [];
      } catch {
        return [];
      }
    });
}

async function measure(path) {
  const from = logSize();
  const start = performance.now();
  const res = await fetch(base + path, { redirect: "manual", cache: "no-store" });
  const ttfb = performance.now() - start;
  await res.arrayBuffer();
  const total = performance.now() - start;
  await new Promise((r) => setTimeout(r, 300)); // let the server flush its log
  const lines = supabaseLines(from);
  return {
    status: res.status,
    ttfb,
    total,
    queries: lines.length,
    queryMs: lines.reduce((sum, e) => sum + e.ms, 0),
  };
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const ms = (x) => `${Math.round(x)}`;

console.log(`Base: ${base}, ${RUNS} warm runs (median)`);
console.log("| Page | Status | Cold TTFB | Cold total | Warm TTFB | Warm total | Supabase requests (warm) | Supabase ms (warm, summed) |");
console.log("|---|---|---|---|---|---|---|---|");
for (const [name, path] of Object.entries(pages)) {
  const cold = await measure(path);
  const warm = [];
  for (let i = 0; i < RUNS; i++) warm.push(await measure(path));
  const q = log ? median(warm.map((w) => w.queries)) : "n/a";
  const qms = log ? ms(median(warm.map((w) => w.queryMs))) : "n/a";
  console.log(
    `| ${name} (\`${path}\`) | ${cold.status} | ${ms(cold.ttfb)} | ${ms(cold.total)} | ` +
      `${ms(median(warm.map((w) => w.ttfb)))} | ${ms(median(warm.map((w) => w.total)))} | ${q} | ${qms} |`,
  );
}
