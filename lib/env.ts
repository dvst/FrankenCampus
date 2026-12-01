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
