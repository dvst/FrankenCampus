import { createBrowserClient } from "@supabase/ssr";
import { readPublicEnv } from "@/lib/env";

// Supabase client for client components. Uses the anon key only.
export function createClient() {
  const { supabaseUrl, supabaseAnonKey } = readPublicEnv();
  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
