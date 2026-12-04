import { randomUUID } from "node:crypto";
import { containsBlockedWord } from "./lab-guard";
import type { AdminClient } from "./lab-attempts";
import type { ModelCreature } from "./lab-schema";
import type { Suggestion } from "./lab-suggestions";

// The one way a lab creature is published (Phase 7 step 8 of app/api/lab,
// shared by the Phase 8 pick in app/actions/lab-pick.ts): one creature row
// with status "proposed" and zero votes, then its degree link and its 2
// association links. The database still applies the Phase 7 pair rule (the
// creature_associations_pair trigger) and the vote threshold (the vote
// trigger reads app_settings). Callers invalidate the creatures cache tag
// after a success: the route with revalidateTag(tag, { expire: 0 }), a Server
// Action with updateTag(tag); both expire the tag at once.

/** Creature id from its title: an ASCII slug plus 8 random characters. */
export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "creature"}-${randomUUID().slice(0, 8)}`;
}

/** Output word filter (Phase 7): true when any text of the creature has a blocked word. */
export function creatureHasBlockedWord(creature: ModelCreature): boolean {
  return (
    containsBlockedWord(creature.title) ||
    containsBlockedWord(creature.description) ||
    containsBlockedWord(creature.topic) ||
    containsBlockedWord(creature.twist) ||
    containsBlockedWord(creature.fromYourIdea) ||
    creature.contributions.some((c) => containsBlockedWord(c.role))
  );
}

/** A suggestion as the creature the Phase 7 lab would have received from the model. */
export function suggestionToCreature(s: Suggestion): ModelCreature {
  return {
    title: s.title,
    description: s.summary,
    format: s.format,
    topic: s.topic,
    twist: s.twist,
    fromYourIdea: s.fromYourIdea,
    associationIds: [...s.associationIds],
    contributions: s.contributions.map((c) => ({ associationId: c.associationId, role: c.role })),
  };
}

export type PublishResult =
  | { ok: true; creatureId: string }
  | { ok: false; step: "creature" | "links" };

/**
 * Saves a lab creature as Proposed with its links. If a link fails the
 * creature row is deleted again (cascade removes partial links), so a failed
 * publish leaves nothing behind. Errors are logged, never returned to users.
 */
export async function publishLabCreature(
  admin: AdminClient,
  input: { creature: ModelCreature; degreeId: string; associationIds: readonly string[] },
): Promise<PublishResult> {
  const { creature, degreeId, associationIds } = input;
  const creatureId = slugify(creature.title);
  const { error: creatureError } = await admin.from("creatures").insert({
    id: creatureId,
    title: creature.title,
    // `summary` stays filled (not null, read by the current pages).
    summary: creature.description,
    description: creature.description,
    format: creature.format,
    topic: creature.topic,
    contributions: creature.contributions,
    twist: creature.twist,
    from_your_idea: creature.fromYourIdea,
    status: "proposed",
  });
  if (creatureError) {
    console.error("[lab] creature insert failed", creatureError);
    return { ok: false, step: "creature" };
  }

  const [degreeLink, assocLink] = await Promise.all([
    admin.from("creature_degrees").insert({ creature_id: creatureId, degree_id: degreeId }),
    admin
      .from("creature_associations")
      .insert(associationIds.map((id) => ({ creature_id: creatureId, association_id: id }))),
  ]);
  if (degreeLink.error || assocLink.error) {
    console.error("[lab] link insert failed", degreeLink.error ?? assocLink.error);
    await admin.from("creatures").delete().eq("id", creatureId);
    return { ok: false, step: "links" };
  }
  return { ok: true, creatureId };
}
