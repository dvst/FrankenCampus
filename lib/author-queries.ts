import { createClient } from "@/lib/supabase/server";
import { getAssociations } from "@/lib/static-data";
import { isMissingColumnError } from "@/lib/comment-view";
import { localizeCreature, parseContentLocale, parseCreatureI18n } from "@/lib/i18n-data";
import type { Association, ContentLocale, CreatureStatus } from "@/lib/types";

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

const PANEL_COLUMNS = "id, title, topic, status, created_at";
const PANEL_I18N_COLUMNS = "source_locale, i18n";

type PanelRow = {
  id: string;
  title: string;
  topic: string | null;
  status: CreatureStatus;
  source_locale?: string | null;
  i18n?: unknown;
};

/** The author panel, with texts in `locale` (English by default). */
export async function getAuthorPanel(locale: ContentLocale = "en"): Promise<AuthorPanelData> {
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
    getAssociations({ locale }).map((a) => [a.id, a]),
  );

  const states = (statesRes.data ?? []) as {
    creature_id: string;
    association_id: string;
    state: ResponseState;
  }[];
  const creatureIds = [...new Set(states.map((s) => s.creature_id))];

  let creatures: PanelCreature[] = [];
  if (creatureIds.length > 0) {
    const loadCreatures = (columns: string) =>
      supabase.from("creatures").select(columns).in("id", creatureIds).order("created_at");
    const [firstCreatureRes, totalsRes] = await Promise.all([
      loadCreatures(`${PANEL_COLUMNS}, ${PANEL_I18N_COLUMNS}`),
      supabase
        .from("creature_vote_totals")
        .select("creature_id, vote_count")
        .in("creature_id", creatureIds),
    ]);
    // Before migration 20250101000020 the language columns do not exist.
    const creatureRes =
      firstCreatureRes.error && isMissingColumnError(firstCreatureRes.error)
        ? await loadCreatures(PANEL_COLUMNS)
        : firstCreatureRes;
    if (creatureRes.error) {
      throw new Error(`Failed to load creatures: ${creatureRes.error.message}`);
    }
    if (totalsRes.error) {
      throw new Error(`Failed to load vote totals: ${totalsRes.error.message}`);
    }
    const totals = new Map<string, number>(
      (totalsRes.data ?? []).map((t) => [t.creature_id as string, t.vote_count as number]),
    );
    const panelRows = (creatureRes.data ?? []) as unknown as PanelRow[];
    creatures = panelRows.map((row) => {
      // Title and topic in the visitor's language (Phase 8, req 5.1).
      const c = localizeCreature(
        {
          id: row.id,
          title: row.title,
          summary: "",
          description: "",
          topic: row.topic ?? "",
          contributions: [],
          status: row.status,
          sourceLocale: parseContentLocale(row.source_locale),
          i18n: parseCreatureI18n(row.i18n),
        },
        locale,
      );
      const stateRows = states.filter((s) => s.creature_id === c.id);
      const associations: PanelAssociation[] = [];
      for (const s of stateRows) {
        const association = allAssociations.get(s.association_id);
        if (!association) continue;
        associations.push({
          association,
          state: s.state,
          mine: myIds.has(s.association_id),
        });
      }
      associations.sort((a, b) =>
        a.association.name.localeCompare(b.association.name),
      );
      return {
        id: c.id,
        title: c.title,
        topic: c.topic,
        status: c.status,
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
