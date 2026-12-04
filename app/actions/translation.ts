"use server";

import { updateTag } from "next/cache";
import { translateCreatureTexts } from "@/lib/bedrock";
import { CREATURES_TAG } from "@/lib/cache-tags";
import { isMissingColumnError } from "@/lib/comment-view";
import {
  TRANSLATION_ROW_COLUMNS,
  ensureTranslation,
  type TranslationRow,
} from "@/lib/creature-translation";
import { getLocale } from "@/lib/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type TranslationRequestResult = { translated: boolean };

const CREATURE_ID = /^[a-z0-9-]{1,80}$/;

/**
 * Lazy translation retry (Phase 8, requirement 5.3), called once by the
 * creature page when the creature has no translation in the visitor's
 * language yet. Server Actions are public POST endpoints, so:
 *
 * - the language is the visitor's, read on the server (cookie, then
 *   Accept-Language), never from the input;
 * - the creature row is read with the service role and every try is claimed
 *   in the database (lib/creature-translation.ts): at most 3 tries per
 *   creature, ever, and 10 minutes apart, whoever calls and however often;
 * - it never touches lab_attempts and returns no text, only whether the
 *   page should refresh.
 */
export async function requestTranslationAction(
  creatureId: unknown,
): Promise<TranslationRequestResult> {
  try {
    if (typeof creatureId !== "string" || !CREATURE_ID.test(creatureId)) {
      return { translated: false };
    }
    const locale = await getLocale();
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("creatures")
      .select(TRANSLATION_ROW_COLUMNS)
      .eq("id", creatureId)
      .maybeSingle();
    if (error) {
      // Migration 20250101000020 not run yet: nothing to translate into.
      if (!isMissingColumnError(error)) console.error("[i18n] translation read failed", error.code);
      return { translated: false };
    }
    if (!data) return { translated: false };
    const outcome = await ensureTranslation(
      admin,
      data as unknown as TranslationRow,
      locale,
      translateCreatureTexts,
    );
    if (outcome !== "translated") return { translated: false };
    updateTag(CREATURES_TAG);
    return { translated: true };
  } catch (err) {
    console.error("[i18n] translation request failed", err instanceof Error ? err.name : "unknown");
    return { translated: false };
  }
}
