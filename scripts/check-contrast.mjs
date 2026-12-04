// Checks WCAG contrast for every theme in styles/themes.css. Run: node scripts/check-contrast.mjs
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../styles/themes.css", import.meta.url), "utf8");
const blocks = [...css.matchAll(/data-theme="([^"]+)"\]\s*{([^}]+)}/g)];
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [["text", "bg", 4.5], ["text", "surface", 4.5], ["text", "surface-2", 4.5], ["muted", "bg", 4.5], ["muted", "surface", 4.5],
  ["primary", "bg", 3], ["primary", "surface", 3], ["on-primary", "primary", 4.5], ["on-accent", "accent", 4.5], ["accent", "surface", 3], ["danger", "surface", 3]];
let bad = 0;
for (const [, name, body] of blocks) {
  const v = Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
  for (const [a, b, min] of pairs) { const r = ratio(v[a], v[b]); if (r < min) { console.log(`LOW  ${name} ${a}/${b}: ${r.toFixed(2)} < ${min}`); bad++; } }
}
console.log(bad ? `FAILED: ${bad}` : `OK: ${blocks.length} themes pass`); process.exit(bad ? 1 : 0);
