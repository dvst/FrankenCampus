"use server";

import { getPersona } from "@/lib/get-role";
import {
  checkSuggestInput,
  suggestError,
  type SuggestResult,
} from "@/lib/lab-idea";
import { getDegree } from "@/lib/static-data";
import { createClient } from "@/lib/supabase/server";

/**
 * "Suggest" in the lab (Phase 8, requirement 9.1, 9.2). Server Actions are
 * public POST endpoints, so the input is checked here: a session, an idea of
 * 1..280 characters after trimming, and a known degree, taken from the
 * student persona on the server (a degree sent by the client is ignored for
 * student personas).
 *
 * Placeholder until task 3.2: after the checks it answers `not_available`.
 * It records no lab attempt and calls no model, so it never uses an attempt.
 * Task 3.2 replaces the last step with the limits check, the single model
 * call and the 3 suggestions.
 */
export async function suggestAction(input: unknown): Promise<SuggestResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return suggestError("no_session");
    const persona = await getPersona();
    const checked = checkSuggestInput(input, persona, (id) => getDegree(id) !== null);
    if (!checked.ok) return checked;
    return suggestError("not_available");
  } catch (err) {
    console.error("[lab] suggest failed", err);
    return suggestError("failed");
  }
}
