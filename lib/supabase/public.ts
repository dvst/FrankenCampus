import "server-only";
import { createClient } from "@supabase/supabase-js";
import { readPublicEnv } from "@/lib/env";
import { timedFetch } from "@/lib/timing";

// Cookie-less Supabase client for cached reads (lib/queries.ts). Cached
// functions cannot read cookies, and their output is shared by every visitor,
// so this client never carries a user session: it uses the anon key only and
// sees exactly what RLS allows the `anon` role (public content tables and the
// creature_vote_totals view). Never use it for per-user data.
// Requests are timed and logged through lib/timing.ts.
export function createPublicClient() {
  const { supabaseUrl, supabaseAnonKey } = readPublicEnv();
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { fetch: timedFetch() },
  });
}
