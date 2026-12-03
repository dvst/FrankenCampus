// WCAG 2.x contrast helpers (requirement 7.5). Pure functions, no DOM.

/** Parses "#rgb" or "#rrggbb" into [r, g, b] (0-255). Throws on anything else. */
export function parseHex(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`Not a hex colour: ${hex}`);
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** Relative luminance as defined by WCAG 2.x. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast ratio between two colours, from 1 to 21. Order does not matter. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Reads the custom properties declared in the first `:root { … }` block of a
 * stylesheet and resolves `var(--x)` aliases. Returns only values that end up
 * as hex colours.
 */
export function readCssColorTokens(css: string): Record<string, string> {
  const root = /:root\s*\{([\s\S]*?)\n\}/.exec(css.replace(/\/\*[\s\S]*?\*\//g, ""));
  if (!root) throw new Error("No :root block found");
  const raw: Record<string, string> = {};
  for (const m of root[1].matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    raw[m[1]] = m[2].trim();
  }
  const resolve = (name: string, seen: Set<string> = new Set()): string | undefined => {
    const value = raw[name];
    if (value === undefined || seen.has(name)) return undefined;
    const alias = /^var\(--([a-z0-9-]+)\)$/i.exec(value);
    if (alias) return resolve(alias[1], new Set(seen).add(name));
    return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(value) ? value : undefined;
  };
  const out: Record<string, string> = {};
  for (const name of Object.keys(raw)) {
    const hex = resolve(name);
    if (hex) out[name] = hex;
  }
  return out;
}
