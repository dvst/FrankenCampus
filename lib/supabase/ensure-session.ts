import { createClient } from "@/lib/supabase/client";
import { createSessionEnsurer, type SessionClient } from "@/lib/session";

// Browser binding of lib/session.ts. One shared ensurer per page load, used by
// SessionBootstrap (after first paint), VoteButton and LabForm (before writing)
// and the author sign-in page (waits for it before signing in).
const ensurer = createSessionEnsurer(
  () => createClient() as unknown as SessionClient,
);

export const ensureSession = ensurer.ensureSession;
export const sessionSettled = ensurer.settled;
