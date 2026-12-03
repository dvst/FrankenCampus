import "server-only";

import { createClient } from "@supabase/supabase-js";
import { readPublicEnv } from "@/lib/env";
import { timedFetch } from "@/lib/timing";

// Service-role Supabase client. Server only, and only for tables that have no
// client policies (lab_attempts) and for the lab's creature inserts.
// Never import this from browser code. Requests are timed via lib/timing.ts.
export function createAdminClient() {
  const { supabaseUrl } = readPublicEnv();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceKey) {
    throw new Error("Missing environment variable: SUPABASE_SERVICE_ROLE_KEY.");
  }
  return createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: timedFetch() },
  });
}
