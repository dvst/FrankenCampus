import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { readPublicEnv } from "@/lib/env";
import { timedFetch } from "@/lib/timing";

// Supabase client for Server Components, Route Handlers and Server Actions.
// Uses the anon key only; the service role key is never used by app code.
// Every request is timed and logged through lib/timing.ts.
export async function createClient() {
  const { supabaseUrl, supabaseAnonKey } = readPublicEnv();
  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    global: { fetch: timedFetch() },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // Safe to ignore: the browser client keeps the session fresh.
        }
      },
    },
  });
}
