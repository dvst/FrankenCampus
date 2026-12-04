"use server";

import { updateTag } from "next/cache";
import { CREATURES_TAG } from "@/lib/cache-tags";
import type { AdminClient } from "@/lib/lab-attempts";
import {
  checkPickable,
  demoFromSuggestion,
  parsePickInput,
  pickError,
  type PickResult,
  type SuggestionSetRow,
} from "@/lib/lab-pick";
import { translateCreatureTexts } from "@/lib/bedrock";
import {
  publishLabCreature,
  suggestionToCreature,
  translatePublished,
} from "@/lib/lab-publish";
import { isMissingTableError } from "@/lib/lab-suggestions";
import { getAssociations } from "@/lib/static-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * "Bring this one to life" (Phase 8, requirement 9.5, 9.7, 9.10). Server
 * Actions are public POST endpoints, so everything is checked here:
 *
 * 1. a set id and an index 0..2, and a session;
 * 2. the set is the caller's, not picked yet and not expired, and the picked
 *    suggestion still passes the lab guardrails (lib/lab-pick.ts);
 * 3. the set is claimed atomically (see claimSet): only one request can mark
 *    it used, so a double click or a second tab cannot publish twice;
 * 4. a model set is published as a Proposed creature through the Phase 7
 *    path (lib/lab-publish.ts: same insert, links, pair trigger, threshold),
 *    translated into the other language (one bounded try, req 5.3) and the
 *    creatures cache tag is expired; a demo set is only shown, as Phase 7
 *    demo creatures never reach the database.
 *
 * The other two suggestions of the set are discarded: they stay in the
 * payload of a used row and can never be picked. Picking never reads or
 * writes lab_attempts: the attempt was spent by Suggest (req 9.7).
 */
export async function pickAction(input: unknown): Promise<PickResult> {
  try {
    const parsed = parsePickInput(input);
    if (!parsed.ok) return parsed;
    const { suggestionSetId, index } = parsed;

    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return pickError("no_session");
    const userId = data.user.id;

    const admin = createAdminClient();
    const { data: row, error: readError } = await admin
      .from("lab_suggestions")
      .select("id, user_id, locale, degree_id, payload, expires_at, used_at")
      .eq("id", suggestionSetId)
      .maybeSingle();
    if (readError) {
      if (isMissingTableError(readError)) {
        console.error("[lab] lab_suggestions table missing: run migration 20250101000018");
        return pickError("not_available");
      }
      throw new Error(`Could not read lab_suggestions: ${readError.message}`);
    }

    const now = new Date();
    const checked = checkPickable(row as SuggestionSetRow | null, {
      userId,
      index,
      now,
      matchableIds: getAssociations({ matchableOnly: true }).map((a) => a.id),
    });
    if (!checked.ok) return checked;
    // `locale` is the language the set was written in (lab_suggestions.locale).
    const { suggestion, source, degreeId, locale } = checked.pickable;

    if (!(await claimSet(admin, { suggestionSetId, userId, index, now }))) {
      // Another request picked it first (or it expired in between).
      return pickError("already_used");
    }

    if (source === "demo") {
      return {
        ok: true,
        published: false,
        demo: demoFromSuggestion(suggestionSetId, index, suggestion),
        messageKey: "lab.pick.demoPicked",
      };
    }

    const creature = suggestionToCreature(suggestion);
    const published = await publishLabCreature(admin, {
      creature,
      degreeId,
      associationIds: suggestion.associationIds,
      sourceLocale: locale,
    });
    if (!published.ok) {
      // Nothing was published, so nothing stays recorded as picked (req 9.10).
      await releaseSet(admin, suggestionSetId, index);
      return pickError("failed");
    }

    // Req 5.3: the creature in the other language, right after the pick and
    // inside the same lab attempt (no lab_attempts row here). A failure keeps
    // the creature; the creature page retries later, a bounded number of times.
    await translatePublished(
      admin,
      { creatureId: published.creatureId, creature, from: locale },
      translateCreatureTexts,
    );

    // Same cache rule as the Phase 7 create: the new creature appears in the
    // feed at once. updateTag is the Server Action form of the route's
    // revalidateTag(tag, { expire: 0 }).
    updateTag(CREATURES_TAG);

    return {
      ok: true,
      published: true,
      creatureId: published.creatureId,
      href: `/creatures/${published.creatureId}`,
      messageKey: "lab.pick.published",
    };
  } catch (err) {
    console.error("[lab] pick failed", err);
    return pickError("failed");
  }
}

/**
 * Marks the set used with one conditional UPDATE (id, owner, not used, not
 * expired) that returns the row. Postgres runs it under a row lock, so two
 * concurrent picks cannot both match `used_at is null`: exactly one gets the
 * row back and goes on to publish. Claiming before the insert (instead of
 * after) means a race can never publish twice; if the publish then fails,
 * releaseSet clears the claim so the student can try again.
 */
async function claimSet(
  admin: AdminClient,
  args: { suggestionSetId: string; userId: string; index: number; now: Date },
): Promise<boolean> {
  const nowIso = args.now.toISOString();
  const { data, error } = await admin
    .from("lab_suggestions")
    .update({ used_at: nowIso, picked_index: args.index })
    .eq("id", args.suggestionSetId)
    .eq("user_id", args.userId)
    .is("used_at", null)
    .gt("expires_at", nowIso)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`Could not claim lab_suggestions: ${error.message}`);
  return Boolean(data);
}

/** Undoes our own claim after a failed publish (only if it is still ours). */
async function releaseSet(admin: AdminClient, suggestionSetId: string, index: number) {
  const { error } = await admin
    .from("lab_suggestions")
    .update({ used_at: null, picked_index: null })
    .eq("id", suggestionSetId)
    .eq("picked_index", index);
  if (error) console.error("[lab] suggestion release failed", error);
}
