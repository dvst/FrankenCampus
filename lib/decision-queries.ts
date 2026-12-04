import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { CREATURES_CACHE_LIFE, CREATURES_TAG } from "@/lib/cache-tags";
import { answersFromStatus, parseAnswerRows, type PairAnswer } from "@/lib/decision";
import { displayAssociations } from "@/lib/creatures";
import type { CreatureDecisionState } from "@/lib/decision-write";
import { createPublicClient } from "@/lib/supabase/public";
import type { CreatureStatus } from "@/lib/types";

// Reads for the Accept / Decline box (Phase 8, requirement 8). Answers are the
// same for every visitor (creature_answers() returns only states), so the page
// read is cached like the creature itself and expired by the same `creatures`
// tag after every stitch write (app/actions/creatures.ts).

// creature_answers() does not exist until migration 20250101000019 is
// applied: PostgREST answers PGRST202 (unknown function) or Postgres 42883.
const MISSING_FUNCTION_CODES = new Set(["PGRST202", "42883"]);

function logAnswersError(error: { code?: string; message: string }) {
  if (MISSING_FUNCTION_CODES.has(error.code ?? "")) {
    console.error("[answers] creature_answers missing: run migration 20250101000019");
  } else {
    console.error("[answers] lookup failed:", error.message);
  }
}

/**
 * Both associations' answers for the creature page, in pair order. Never
 * throws: when the function is missing or fails, the answers are derived from
 * the status (Alive: both accepted; otherwise waiting).
 */
export async function getCreatureAnswers(
  creatureId: string,
  status: CreatureStatus,
  pairIds: string[],
): Promise<PairAnswer[]> {
  "use cache: remote";
  cacheTag(CREATURES_TAG);
  cacheLife(CREATURES_CACHE_LIFE);
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase.rpc("creature_answers", {
      p_creature: creatureId,
    });
    if (error) {
      logAnswersError(error);
      return answersFromStatus(status, pairIds);
    }
    return parseAnswerRows(data, pairIds) ?? answersFromStatus(status, pairIds);
  } catch (err) {
    console.error("[answers] lookup failed:", err);
    return answersFromStatus(status, pairIds);
  }
}

// Minimal slice of the Supabase client used by loadDecisionState.
type Row = {
  status?: unknown;
  creature_associations?: { association_id?: unknown }[] | null;
} | null;

export interface DecisionStateClient {
  from(table: "creatures"): {
    select(columns: "status, creature_associations(association_id)"): {
      eq(column: "id", value: string): {
        eq(column: "hidden", value: false): {
          maybeSingle(): PromiseLike<{ data: Row; error: { message: string } | null }>;
        };
      };
    };
  };
  rpc(
    fn: "creature_answers",
    args: { p_creature: string },
  ): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
}

const STATUSES: readonly CreatureStatus[] = ["proposed", "voted", "stitching", "alive"];

/**
 * Fresh state for the decision write, read with the caller's own client (no
 * cache), so the server checks the stage and pair as they are right now.
 * Throws on a failed creature read; unknown answers come back as null.
 */
export async function loadDecisionState(
  client: DecisionStateClient,
  creatureId: string,
): Promise<CreatureDecisionState | null> {
  const [creatureRes, answersRes] = await Promise.all([
    client
      .from("creatures")
      .select("status, creature_associations(association_id)")
      .eq("id", creatureId)
      .eq("hidden", false)
      .maybeSingle(),
    client.rpc("creature_answers", { p_creature: creatureId }),
  ]);
  if (creatureRes.error) {
    throw new Error(`Failed to load creature: ${creatureRes.error.message}`);
  }
  const row = creatureRes.data;
  if (!row || !STATUSES.includes(row.status as CreatureStatus)) return null;
  const associationIds = (row.creature_associations ?? [])
    .map((a) => a.association_id)
    .filter((id): id is string => typeof id === "string");
  if (answersRes.error) logAnswersError(answersRes.error);
  const answers = answersRes.error
    ? null
    : parseAnswerRows(answersRes.data, displayAssociations(associationIds));
  return { status: row.status as CreatureStatus, associationIds, answers };
}
