"use server";

import { revalidatePath, updateTag } from "next/cache";
import {
  persistActAs,
  toAssociationArg,
  ACT_AS_ERRORS,
  type ActAsClient,
  type ActAsResult,
} from "@/lib/act-as";
import { CREATURES_TAG } from "@/lib/cache-tags";
import { getAssociations } from "@/lib/static-data";
import { createClient } from "@/lib/supabase/server";

/**
 * Switches the visitor's demo role: "student" or an association id. The value
 * is checked against the known associations, the role is stored for the
 * caller's own anonymous session by the act_as() database function, and every
 * page is rendered again so the top bar and author actions follow the role.
 * Returns `{ ok: false, code, message }` instead of throwing.
 */
export async function actAs(role: unknown): Promise<ActAsResult> {
  const ids = getAssociations().map((a) => a.id);
  const association = toAssociationArg(role, ids);
  if (association === undefined) {
    return {
      ok: false,
      code: "invalid_input",
      message: ACT_AS_ERRORS.invalid_input,
    };
  }
  const supabase = await createClient();
  const result = await persistActAs(
    supabase as unknown as ActAsClient,
    association,
  );
  if (result.ok) {
    updateTag(CREATURES_TAG);
    revalidatePath("/", "layout");
  }
  return result;
}
