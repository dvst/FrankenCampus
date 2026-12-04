// Reads and checks the public Supabase variables.
// SUPABASE_SERVICE_ROLE_KEY is deliberately not handled here: only the seed script uses it.

export type PublicEnv = {
  supabaseUrl: string;
  supabaseAnonKey: string;
};

export function readPublicEnv(
  source: Record<string, string | undefined> = {
    // Accessed statically so Next.js can inline these values in browser bundles.
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  },
): PublicEnv {
  const supabaseUrl = source.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = source.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  const missing: string[] = [];
  if (!supabaseUrl) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!supabaseAnonKey) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (missing.length > 0 || !supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      `Missing environment variable(s): ${missing.join(", ")}. Copy .env.example to .env.local and fill them in.`,
    );
  }

  try {
    new URL(supabaseUrl);
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not a valid URL.");
  }

  return { supabaseUrl, supabaseAnonKey };
}

// Whole numbers written as plain digits, with optional surrounding whitespace.
// Rejects signs, decimals, exponents, hex and trailing text ("10abc", "1.5", "1e3").
const DIGITS = /^\d+$/;

function parseIntAtLeast(
  value: string | null | undefined,
  fallback: number,
  min: number,
): number {
  const text = value?.trim() ?? "";
  if (!DIGITS.test(text)) return fallback;
  const n = Number(text);
  return Number.isSafeInteger(n) && n >= min ? n : fallback;
}

/**
 * Parses a positive whole number (1 or more) from an environment value.
 * Missing, empty, non-numeric, zero, negative or decimal values give `fallback`.
 */
export function parsePositiveInt(value: string | null | undefined, fallback: number): number {
  return parseIntAtLeast(value, fallback, 1);
}

/**
 * Like parsePositiveInt but also accepts 0. Used for DAILY_GLOBAL_CAP, where
 * 0 is a deliberate setting that closes the lab for everyone.
 */
export function parseNonNegativeInt(value: string | null | undefined, fallback: number): number {
  return parseIntAtLeast(value, fallback, 0);
}
