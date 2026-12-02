import { createClient } from "@/lib/supabase/server";
import type {
  Association,
  Creature,
  CreatureFormat,
  CreatureStatus,
  Degree,
} from "@/lib/types";

// Read-only queries for Server Components. Content tables are public under RLS;
// vote counts come from the creature_vote_totals view (no user ids).

type CreatureRow = {
  id: string;
  title: string;
  summary: string;
  format: CreatureFormat;
  topic: string;
  status: CreatureStatus;
  creature_degrees: { degree_id: string }[];
  creature_associations: { association_id: string }[];
};

const CREATURE_SELECT =
  "id, title, summary, format, topic, status, creature_degrees(degree_id), creature_associations(association_id)";

async function toCreatures(rows: CreatureRow[]): Promise<Creature[]> {
  if (rows.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("creature_vote_totals")
    .select("creature_id, vote_count")
    .in(
      "creature_id",
      rows.map((r) => r.id),
    );
  if (error) throw new Error(`Failed to load vote totals: ${error.message}`);
  const totals = new Map<string, number>(
    (data ?? []).map((t) => [t.creature_id as string, t.vote_count as number]),
  );
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    summary: r.summary,
    format: r.format,
    topic: r.topic,
    status: r.status,
    degreeIds: r.creature_degrees.map((d) => d.degree_id),
    associationIds: r.creature_associations.map((a) => a.association_id),
    votes: totals.get(r.id) ?? 0,
  }));
}

export async function getDegrees(): Promise<Degree[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("degrees")
    .select("id, name, campus, courses(id, name, topics)")
    .order("name");
  if (error) throw new Error(`Failed to load degrees: ${error.message}`);
  return data ?? [];
}

export async function getDegree(id: string): Promise<Degree | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("degrees")
    .select("id, name, campus, courses(id, name, topics)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load degree: ${error.message}`);
  return data;
}

export async function getAssociations(
  options: { matchableOnly?: boolean } = {},
): Promise<Association[]> {
  const supabase = await createClient();
  let query = supabase
    .from("associations")
    .select("id, display_name, theme, campus, color");
  if (options.matchableOnly) query = query.eq("matchable", true);
  const { data, error } = await query;
  if (error) throw new Error(`Failed to load associations: ${error.message}`);
  return (data ?? []).map((a) => ({
    id: a.id,
    displayName: a.display_name,
    theme: a.theme,
    campus: a.campus,
    color: a.color,
  }));
}

export async function getCreaturesForDegree(
  degreeId: string,
): Promise<Creature[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("creatures")
    .select(`${CREATURE_SELECT}, degree_filter:creature_degrees!inner(degree_id)`)
    .eq("degree_filter.degree_id", degreeId)
    .eq("hidden", false)
    .order("created_at");
  if (error) throw new Error(`Failed to load creatures: ${error.message}`);
  return toCreatures((data ?? []) as unknown as CreatureRow[]);
}

export async function getCreature(id: string): Promise<Creature | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("creatures")
    .select(CREATURE_SELECT)
    .eq("id", id)
    .eq("hidden", false)
    .maybeSingle();
  if (error) throw new Error(`Failed to load creature: ${error.message}`);
  if (!data) return null;
  const [creature] = await toCreatures([data as unknown as CreatureRow]);
  return creature;
}

export const DEFAULT_VOTE_THRESHOLD = 5;

export async function getVoteThreshold(): Promise<number> {
  const supabase = await createClient();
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
