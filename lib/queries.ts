import { cacheLife, cacheTag } from "next/cache";
import { CREATURES_CACHE_LIFE, CREATURES_TAG } from "@/lib/cache-tags";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { parseContributions } from "@/lib/contributions";
import type { Creature, CreatureFormat, CreatureStatus } from "@/lib/types";

// Read-only queries for Server Components. Content tables are public under RLS;
// vote counts come from the creature_vote_totals view (no user ids).
// Degrees and associations are static data: see lib/static-data.ts.
//
// Caching (requirement 1.5): the reads that are the same for every visitor
// (feed, detail, vote threshold) are cached with `'use cache: remote'`, so an
// entry is shared across serverless instances, revalidated every 30 s and
// invalidated by the `creatures` tag after vote, create, stitch and report
// (see lib/cache-tags.ts). They use the cookie-less anon client, so a cached
// entry can never hold one user's data. The per-user reads at the bottom of
// this file (the caller's votes) read cookies and are never cached.

type CreatureRow = {
  id: string;
  title: string;
  summary: string;
  description: string | null;
  contributions: unknown;
  twist: string | null;
  from_your_idea: string | null;
  format: CreatureFormat;
  topic: string;
  status: CreatureStatus;
  creature_degrees: { degree_id: string }[];
  creature_associations: { association_id: string }[];
};

const CREATURE_SELECT =
  "id, title, summary, description, contributions, twist, from_your_idea, format, topic, status, creature_degrees(degree_id), creature_associations(association_id)";

type PublicClient = ReturnType<typeof createPublicClient>;

async function getVoteTotals(
  supabase: PublicClient,
  creatureIds: string[],
): Promise<Map<string, number>> {
  if (creatureIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from("creature_vote_totals")
    .select("creature_id, vote_count")
    .in("creature_id", creatureIds);
  if (error) throw new Error(`Failed to load vote totals: ${error.message}`);
  return new Map<string, number>(
    (data ?? []).map((t) => [t.creature_id as string, t.vote_count as number]),
  );
}

function toCreature(r: CreatureRow, totals: Map<string, number>): Creature {
  return {
    id: r.id,
    title: r.title,
    summary: r.summary,
    description: r.description?.trim() ? r.description : r.summary,
    contributions: parseContributions(r.contributions),
    twist: r.twist?.trim() || undefined,
    fromYourIdea: r.from_your_idea?.trim() || undefined,
    format: r.format,
    topic: r.topic,
    status: r.status,
    degreeIds: r.creature_degrees.map((d) => d.degree_id),
    associationIds: r.creature_associations.map((a) => a.association_id),
    votes: totals.get(r.id) ?? 0,
  };
}

export async function getCreaturesForDegree(
  degreeId: string,
): Promise<Creature[]> {
  "use cache: remote";
  cacheTag(CREATURES_TAG);
  cacheLife(CREATURES_CACHE_LIFE);
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("creatures")
    .select(`${CREATURE_SELECT}, degree_filter:creature_degrees!inner(degree_id)`)
    .eq("degree_filter.degree_id", degreeId)
    .eq("hidden", false)
    .order("created_at");
  if (error) throw new Error(`Failed to load creatures: ${error.message}`);
  const rows = (data ?? []) as unknown as CreatureRow[];
  // The totals need the ids of this degree's creatures, so they run after.
  const totals = await getVoteTotals(
    supabase,
    rows.map((r) => r.id),
  );
  return rows.map((r) => toCreature(r, totals));
}

export async function getCreaturesForAssociation(
  associationId: string,
): Promise<Creature[]> {
  "use cache: remote";
  cacheTag(CREATURES_TAG);
  cacheLife(CREATURES_CACHE_LIFE);
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("creatures")
    .select(
      `${CREATURE_SELECT}, association_filter:creature_associations!inner(association_id)`,
    )
    .eq("association_filter.association_id", associationId)
    .eq("hidden", false)
    .order("created_at");
  if (error) throw new Error(`Failed to load creatures: ${error.message}`);
  const rows = (data ?? []) as unknown as CreatureRow[];
  const totals = await getVoteTotals(
    supabase,
    rows.map((r) => r.id),
  );
  return rows.map((r) => toCreature(r, totals));
}

export async function getCreature(id: string): Promise<Creature | null> {
  "use cache: remote";
  cacheTag(CREATURES_TAG);
  cacheLife(CREATURES_CACHE_LIFE);
  const supabase = createPublicClient();
  // The row and its vote total only need the id, so they run in parallel
  // (requirement 1.3). The total of a hidden or missing creature is ignored.
  const [{ data, error }, totals] = await Promise.all([
    supabase
      .from("creatures")
      .select(CREATURE_SELECT)
      .eq("id", id)
      .eq("hidden", false)
      .maybeSingle(),
    getVoteTotals(supabase, [id]),
  ]);
  if (error) throw new Error(`Failed to load creature: ${error.message}`);
  if (!data) return null;
  return toCreature(data as unknown as CreatureRow, totals);
}

// Phase 7 (req 2.3): 2 votes wake a creature up (migration 13 sets the same).
export const DEFAULT_VOTE_THRESHOLD = 2;

export async function getVoteThreshold(): Promise<number> {
  "use cache: remote";
  cacheTag(CREATURES_TAG);
  cacheLife(CREATURES_CACHE_LIFE);
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "vote_threshold")
    .maybeSingle();
  if (error) throw new Error(`Failed to load vote threshold: ${error.message}`);
  const n = Number.parseInt(data?.value ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_VOTE_THRESHOLD;
}

// Returns the ids (among creatureIds) the current user voted for. Votes RLS
// limits rows to the caller's own, so no other user's data is read. A visitor
// without a session yet gets an empty set.
export async function getVotedCreatureIds(
  creatureIds: string[],
): Promise<Set<string>> {
  if (creatureIds.length === 0) return new Set();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("votes")
    .select("creature_id")
    .in("creature_id", creatureIds);
  if (error) throw new Error(`Failed to load your votes: ${error.message}`);
  return new Set((data ?? []).map((v) => v.creature_id as string));
}

// All the creature ids the current user voted for. It needs no creature ids,
// so a feed page can run it in parallel with the feed query (requirement 1.3).
// Votes RLS returns only the caller's own rows (at most one per creature);
// a visitor without a session yet gets an empty set.
export async function getMyVotedCreatureIds(): Promise<Set<string>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("votes").select("creature_id");
  if (error) throw new Error(`Failed to load your votes: ${error.message}`);
  return new Set((data ?? []).map((v) => v.creature_id as string));
}
