"use server";

import {
  buildSuggestPrompt,
  callBedrockSuggestions,
  suggestionsCheck,
} from "@/lib/bedrock";
import { buildDemoSuggestions } from "@/lib/demo-suggestions";
import { getPersona } from "@/lib/get-role";
import { getLocale } from "@/lib/i18n/server";
import {
  finishLabAttempt,
  loadCounts,
  recordRejection,
  reserveLabAttempt,
  type AdminClient,
} from "@/lib/lab-attempts";
import { fallsBackToDemo, isLabError } from "@/lib/lab-errors";
import { containsBlockedWord } from "@/lib/lab-guard";
import {
  checkSuggestInput,
  suggestError,
  type SuggestResult,
} from "@/lib/lab-idea";
import {
  SUGGESTION_PAYLOAD_VERSION,
  describeSuggestAssociation,
  isMissingTableError,
  parseLabLocale,
  suggestionHasBlockedWord,
  type Suggestion,
  type SuggestionPayload,
  type SuggestionSource,
} from "@/lib/lab-suggestions";
import { isJudgeCode, readLabLimits, remainingFor, resetLabel, type Tier } from "@/lib/limits";
import { getAssociations, getDegree } from "@/lib/static-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * "Suggest" in the lab (Phase 8, requirement 9.1 to 9.4, 9.7 to 9.9). Server
 * Actions are public POST endpoints, so everything is checked here:
 *
 * 1. a session, an idea of 1..280 characters and a known degree (taken from
 *    the student persona on the server);
 * 2. the lab_suggestions table exists (else not_available, no attempt used);
 * 3. the offensive-word filter (no attempt used, logged as a rejection);
 * 4. one lab attempt, with the same limits as the Phase 7 route (temporary
 *    block, global cap, judge tier, post-insert re-check);
 * 5. ONE suggestions call (main, retry, fallback inside this same attempt);
 *    when the model is unavailable or throttled, the demo vault answers;
 * 6. the 3 suggestions are stored as one set (1 hour) and returned.
 *
 * Nothing is published here: task 3.3 picks one suggestion of the set.
 * The judge code travels in the input (`judgeCode`) and is compared on the
 * server with JUDGE_ACCESS_CODE, which never reaches the browser.
 */
export async function suggestAction(input: unknown): Promise<SuggestResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return suggestError("no_session");
    const userId = data.user.id;
    const persona = await getPersona();
    const checked = checkSuggestInput(input, persona, (id) => getDegree(id) !== null);
    if (!checked.ok) return checked;
    const { idea, degreeId } = checked;
    const body = input as Record<string, unknown>;
    // Active language from the server (cookie, then Accept-Language), never
    // from the client input (requirement 9.8).
    const locale = parseLabLocale(await getLocale());
    const tier: Tier = isJudgeCode(
      typeof body.judgeCode === "string" ? body.judgeCode : null,
      process.env.JUDGE_ACCESS_CODE,
    )
      ? "judge"
      : "friend";
    // Degree and associations in the active language for the prompt (req 9.8).
    const degree = getDegree(degreeId, locale)!;
    const globalCap = readLabLimits().globalCap;

    const admin = createAdminClient();
    const [counts, ready] = await Promise.all([
      loadCounts(admin, userId),
      suggestionsTableReady(admin, userId),
    ]);
    const remainingBefore = remainingFor({ tier, ...counts, globalCap });
    if (!ready) return suggestError("not_available", { remaining: remainingBefore });

    if (containsBlockedWord(idea)) {
      await recordRejection(admin, userId);
      return suggestError("input_rejected", {
        remaining: remainingBefore,
        messageKey: "lab.suggest.blocked",
      });
    }

    const reservation = await reserveLabAttempt(admin, userId, { tier, counts, globalCap });
    if (!reservation.ok) {
      return suggestError(reservation.code, {
        remaining: reservation.remaining,
        ...(reservation.code === "limit_reached"
          ? { messageKey: "lab.limitDetail" as const, messageVars: { resetAt: resetLabel(new Date(), locale) } }
          : {}),
      });
    }
    const { attemptId, remaining } = reservation;

    const associations = getAssociations({ matchableOnly: true, locale });
    let suggestions: Suggestion[];
    let source: SuggestionSource = "model";
    try {
      const { value } = await callBedrockSuggestions(
        buildSuggestPrompt(locale, {
          associations: associations.map(describeSuggestAssociation),
          degree: {
            name: degree.name,
            topics: degree.courses.flatMap((c) => c.topics).slice(0, 12),
          },
          idea,
        }),
        suggestionsCheck(
          associations.map((a) => a.id),
          idea,
        ),
      );
      if (value.kind === "rejected" || value.suggestions.some(suggestionHasBlockedWord)) {
        // The model's reason is never shown, only the friendly message.
        await Promise.all([
          finishLabAttempt(admin, attemptId, "rejected"),
          recordRejection(admin, userId),
        ]);
        return suggestError("input_rejected", { remaining });
      }
      suggestions = value.suggestions;
    } catch (e) {
      const code = isLabError(e) ? e.code : "model_unavailable";
      console.error("[lab] suggestions model failed", code);
      if (!fallsBackToDemo(code)) {
        // invalid_output: the attempt stays spent, as in the Phase 7 lab.
        return suggestError("invalid_output", { remaining });
      }
      // Requirement 9.9: the demo vault answers with 3 pairs for this idea.
      suggestions = buildDemoSuggestions({ idea, degreeId, locale });
      source = "demo";
    }

    const payload: SuggestionPayload = {
      version: SUGGESTION_PAYLOAD_VERSION,
      source,
      suggestions,
    };
    const { data: set, error: storeError } = await admin
      .from("lab_suggestions")
      .insert({ user_id: userId, locale, idea, degree_id: degreeId, payload })
      .select("id, expires_at")
      .single();
    if (storeError || !set) {
      console.error("[lab] suggestions store failed", storeError);
      return suggestError("failed", { remaining });
    }
    // A demo answer keeps the attempt as "failed": the model did not answer.
    if (source === "model") await finishLabAttempt(admin, attemptId, "ok");

    return {
      ok: true,
      suggestionSetId: set.id as string,
      expiresAt: new Date(set.expires_at as string).toISOString(),
      locale,
      source,
      suggestions,
      remaining,
      messageKey: source === "demo" ? "lab.suggest.readyDemo" : "lab.suggest.ready",
    };
  } catch (err) {
    console.error("[lab] suggest failed", err);
    return suggestError("failed");
  }
}

/**
 * True when lab_suggestions can be used. A missing table (migration not run)
 * makes Suggest answer not_available before any attempt is used; any other
 * error is thrown and reported as failed.
 */
async function suggestionsTableReady(admin: AdminClient, userId: string): Promise<boolean> {
  const { error } = await admin
    .from("lab_suggestions")
    // A GET (not head), so a missing table comes back with its error code.
    .select("id")
    .eq("user_id", userId)
    .limit(1);
  if (!error) return true;
  if (isMissingTableError(error)) {
    console.error("[lab] lab_suggestions table missing: run migration 20250101000018");
    return false;
  }
  throw new Error(`Could not read lab_suggestions: ${error.message}`);
}
