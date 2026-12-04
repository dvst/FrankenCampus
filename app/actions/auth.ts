"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { CREATURES_TAG } from "@/lib/cache-tags";
import { createClient } from "@/lib/supabase/server";

/**
 * Ends the Supabase session (the cookies are cleared through the server
 * client), expires the cached creature lists, revalidates every page so the
 * role badge and menu are rendered again, and returns to the home page with
 * `?bye=1`, which shows the confirmation message.
 *
 * It takes no input, so there is nothing to validate. A sign-out failure is
 * logged and does not block the redirect: the user still lands on a page that
 * shows the real session state.
 */
export async function signOut(): Promise<void> {
  await endSession();
  // redirect() throws, so it stays outside the try block.
  redirect("/?bye=1");
}

/**
 * "Reset my demo identity" (Phase 7, requirement 1.5): signs out the anonymous
 * session so the next vote, comment or Act as creates a fresh one, then returns
 * home with `?bye=reset`, which explains that earlier votes and comments stay
 * with the old identity. Takes no input.
 */
export async function resetDemoIdentity(): Promise<void> {
  await endSession();
  redirect("/?bye=reset");
}

async function endSession(): Promise<void> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();
    if (error) console.error("Sign out failed:", error.message);
  } catch (err) {
    console.error("Sign out failed:", err);
  }
  updateTag(CREATURES_TAG);
  revalidatePath("/", "layout");
}
