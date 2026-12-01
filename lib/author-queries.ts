import { createClient } from "@/lib/supabase/server";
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
  if (!user || user.is_anonymous) return { kind: "signed-out" };

  // RLS: returns only the caller's own memberships.
  const { data: memberships, error: memberError } = await supabase
    .from("association_authors")
    .select("association_id");
  if (memberError) {
    throw new Error(`Failed to load memberships: ${memberError.message}`);
  }
  const myIds = new Set((memberships ?? []).map((m) => m.association_id as string));
  if (myIds.size === 0) return { kind: "not-author" };

  const [assocRes, statesRes] = await Promise.all([
    supabase.from("associations").select("id, display_name, theme, campus, color"),
    supabase.rpc("author_panel_states"),
  ]);
  if (assocRes.error) {
    throw new Error(`Failed to load associations: ${assocRes.error.message}`);
  }
  if (statesRes.error) {
    throw new Error(`Failed to load response states: ${statesRes.error.message}`);
  }
  const allAssociations = new Map<string, Association>(
    (assocRes.data ?? []).map((a) => [
      a.id as string,
      {
        id: a.id,
        displayName: a.display_name,
        theme: a.theme,
        campus: a.campus,
        color: a.color,
      },
    ]),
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
        .select("id, title, status, created_at")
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
        a.association.displayName.localeCompare(b.association.displayName),
      );
      return {
        id: c.id,
        title: c.title,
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
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  return { kind: "author", associations: mine, creatures };
}
