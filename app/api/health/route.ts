import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { readPublicEnv } from "@/lib/env";
import { timedFetch, withServerTiming } from "@/lib/timing";

// GET /api/health. Used by the GitHub Actions keep-alive and the uptime monitor.
// Reads one small piece of public data from Supabase (rotating by day, so the
// project sees different activity) and never calls Amazon Bedrock.
// Returns 200 when Supabase answers and 503 when it does not.
const ROTATION = ["creatures", "degrees", "associations"] as const;

// Returns its Supabase timing in a Server-Timing header.
export const GET = withServerTiming(handleGet);

async function handleGet() {
  // Opt into request-time rendering so every call really reaches Supabase.
  await connection();
  const table = ROTATION[Math.floor(Date.now() / 86_400_000) % ROTATION.length];
  try {
    const { supabaseUrl, supabaseAnonKey } = readPublicEnv();
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: timedFetch() },
    });
    const { count, error } = await supabase
      .from(table)
      .select("id", { count: "exact", head: true });
    if (error) throw error;
    return Response.json(
      { status: "ok", checked: table, count },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("[health] failed", e instanceof Error ? e.message : "unknown");
    return Response.json(
      { status: "error", checked: table },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
