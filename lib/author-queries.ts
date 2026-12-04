import { createClient } from "@/lib/supabase/server";
import { getAssociations } from "@/lib/static-data";
import type { Association, CreatureStatus } from "@/lib/types";

// Queries for the /author panel. Anon-key client only; every read goes through RLS
// or through author_panel_states(), which returns only response states.

export type ResponseState = "accepted" | "declined" | "pending";

export type PanelAssociation = {
  association: Association;
  state: ResponseState;
  mine: boolean;
};

export type PanelCreature = {
  id: string;
  title: string;
  topic: string;
  status: CreatureStatus;
  votes: number;
  associations: PanelAssociation[];
  // Ids of the author's own associations that are part of this creature.
  myAssociationIds: string[];
};

export type AuthorPanelData =
  | { kind: "signed-out" }
  | { kind: "not-author" }
  | {
      kind: "author";
      associations: Association[];
      creatures: PanelCreature[];
    };

export async function getAuthorPanel(): Promise<AuthorPanelData> {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  // Anonymous "Act as" sessions can be authors; the membership rows decide.
  if (!user) return { kind: "signed-out" };

  // Independent queries run in parallel (requirement 1.3).
  // RLS: the first returns only the caller's own memberships.
  const [membershipRes, statesRes] = await Promise.all([
    supabase.from("association_authors").select("association_id"),
    supabase.rpc("author_panel_states"),
  ]);
  const { data: memberships, error: memberError } = membershipRes;
  if (memberError) {
    throw new Error(`Failed to load memberships: ${memberError.message}`);
  }
  const myIds = new Set((memberships ?? []).map((m) => m.association_id as string));
  if (myIds.size === 0) return { kind: "not-author" };

  if (statesRes.error) {
    throw new Error(`Failed to load response states: ${statesRes.error.message}`);
  }
  // Associations are static data (lib/static-data.ts).
  const allAssociations = new Map<string, Association>(
    getAssociations().map((a) => [a.id, a]),
  );

  const states = (statesRes.data ?? []) as {
    creature_id: string;
    association_id: string;
    state: ResponseState;
  }[];
  const creatureIds = [...new Set(states.map((s) => s.creature_id))];

  let creatures: PanelCreature[] = [];
  if (creatureIds.length > 0) {
    const [creatureRes, totalsRes] = await Promise.all([
      supabase
        .from("creatures")
        .select("id, title, topic, status, created_at")
        .in("id", creatureIds)
        .order("created_at"),
      supabase
        .from("creature_vote_totals")
        .select("creature_id, vote_count")
        .in("creature_id", creatureIds),
    ]);
    if (creatureRes.error) {
      throw new Error(`Failed to load creatures: ${creatureRes.error.message}`);
    }
    if (totalsRes.error) {
      throw new Error(`Failed to load vote totals: ${totalsRes.error.message}`);
    }
    const totals = new Map<string, number>(
      (totalsRes.data ?? []).map((t) => [t.creature_id as string, t.vote_count as number]),
    );
    creatures = (creatureRes.data ?? []).map((c) => {
      const rows = states.filter((s) => s.creature_id === c.id);
      const associations: PanelAssociation[] = [];
      for (const row of rows) {
        const association = allAssociations.get(row.association_id);
        if (!association) continue;
        associations.push({
          association,
          state: row.state,
          mine: myIds.has(row.association_id),
        });
      }
      associations.sort((a, b) =>
        a.association.name.localeCompare(b.association.name),
      );
      return {
        id: c.id,
        title: c.title,
        topic: (c.topic as string | null) ?? "",
        status: c.status as CreatureStatus,
        votes: totals.get(c.id) ?? 0,
        associations,
        myAssociationIds: associations.filter((a) => a.mine).map((a) => a.association.id),
      };
    });
  }

  const mine = [...myIds]
    .map((id) => allAssociations.get(id))
    .filter((a): a is Association => a !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name));

  return { kind: "author", associations: mine, creatures };
}
