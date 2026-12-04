"use server";

import { revalidatePath, updateTag } from "next/cache";
import {
  persistActAs,
  toActAsArgs,
  ACT_AS_ERRORS,
  type ActAsClient,
  type ActAsResult,
} from "@/lib/act-as";
import { CREATURES_TAG } from "@/lib/cache-tags";
import { getPersonaIds } from "@/lib/persona-catalog";
import { createClient } from "@/lib/supabase/server";

/**
 * Switches the visitor's demo persona: "student:<degree>", "author:<id>",
 * plain "student", or a bare association id (Phase 7). The value is checked
 * against the known degrees and associations, the persona is stored for the
 * caller's own anonymous session by the act_as() database function, and every
 * page is rendered again so the top bar and author actions follow it.
 * Returns `{ ok: false, code, message }` instead of throwing.
 */
export async function actAs(value: unknown): Promise<ActAsResult> {
  const args = toActAsArgs(value, getPersonaIds());
  if (args === undefined) {
    return {
      ok: false,
      code: "invalid_input",
      message: ACT_AS_ERRORS.invalid_input,
    };
  }
  const supabase = await createClient();
  const result = await persistActAs(
    supabase as unknown as ActAsClient,
    args.association,
    args.degree,
  );
  if (result.ok) {
    updateTag(CREATURES_TAG);
    revalidatePath("/", "layout");
  }
  return result;
}
