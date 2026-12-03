import { connection } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import { summarizeHealth, type HealthCheck } from "@/lib/health";
import { withServerTiming } from "@/lib/timing";

// GET /api/health. Used by the GitHub Actions keep-alive workflow
// (.github/workflows/keepalive.yml) and the uptime monitor.
// Reads two different public Supabase sources in parallel with the anon key
// (see lib/health.ts) and never calls Amazon Bedrock.
// Returns 200 with {ok:true} only when both reads succeed, else 503 with
// {ok:false, failed:[...]}. Raw error messages stay in the server log.

// Each read gets its own time limit so a hung request becomes a clear 503.
const READ_TIMEOUT_MS = 8_000;

const NO_STORE = { "Cache-Control": "no-store" };

// Returns its Supabase timings in a Server-Timing header.
export const GET = withServerTiming(handleGet);

async function handleGet() {
  // Opt into request-time rendering so every call really reaches Supabase.
  await connection();
  const start = performance.now();

  let client: ReturnType<typeof createPublicClient>;
  try {
    client = createPublicClient();
  } catch (e) {
    logFailure("client", e);
    const { status, body } = summarizeHealth(
      { creatures: false, creature_vote_totals: false },
      performance.now() - start,
    );
    return Response.json(body, { status, headers: NO_STORE });
  }

  const [creatures, creatureVoteTotals] = await Promise.all([
    check("creatures", () =>
      client
        .from("creatures")
        .select("id", { count: "exact", head: true })
        .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS)),
    ),
    check("creature_vote_totals", () =>
      client
        .from("creature_vote_totals")
        .select("creature_id")
        .limit(1)
        .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS)),
    ),
  ]);

  const { status, body } = summarizeHealth(
    { creatures, creature_vote_totals: creatureVoteTotals },
    performance.now() - start,
  );
  return Response.json(body, { status, headers: NO_STORE });
}

/** Runs one read; true when Supabase answered without an error. */
async function check(
  name: HealthCheck,
  read: () => PromiseLike<{ error: unknown }>,
): Promise<boolean> {
  try {
    const { error } = await read();
    if (error) {
      logFailure(name, error);
      return false;
    }
    return true;
  } catch (e) {
    logFailure(name, e);
    return false;
  }
}

function logFailure(name: string, e: unknown) {
  const message =
    e && typeof e === "object" && "message" in e && typeof e.message === "string"
      ? e.message
      : "unknown";
  console.error("[health] check failed", JSON.stringify({ check: name, message }));
}
