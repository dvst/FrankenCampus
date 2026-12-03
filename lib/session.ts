// Anonymous session logic, kept free of React and of the Supabase browser
// client so it can be unit tested. The browser binding lives in
// lib/supabase/ensure-session.ts.
//
// Requirement 1.4: the anonymous sign-in never blocks rendering. Pages render
// for visitors without a session; vote and create await ensureSession() first.

export type SessionResult =
  | { ok: true; userId: string }
  | { ok: false; code: "session_unavailable" };

type MaybeSession = { user: { id: string } } | null;

// Minimal slice of the Supabase auth client used here.
export interface SessionClient {
  auth: {
    getSession(): Promise<{ data: { session: MaybeSession } }>;
    signInAnonymously(): Promise<{
      data: { session: MaybeSession };
      error: { message: string } | null;
    }>;
  };
}

export interface SessionEnsurer {
  /**
   * Resolves with the current user, signing in anonymously only when there is
   * no session at all. An existing session (anonymous or author) is reused, so
   * an author session is never replaced. Never throws.
   */
  ensureSession(): Promise<SessionResult>;
  /** Resolves once any in-flight ensureSession() call has finished. */
  settled(): Promise<void>;
}

export function createSessionEnsurer(
  getClient: () => SessionClient,
): SessionEnsurer {
  // Concurrent callers share one in-flight call, so React strict-mode double
  // effects or a fast click never create two anonymous users. It is cleared
  // when it settles, so a failure can be retried and a later sign-out is seen.
  let inFlight: Promise<SessionResult> | null = null;

  async function run(): Promise<SessionResult> {
    try {
      const auth = getClient().auth;
      const { data } = await auth.getSession();
      if (data.session) return { ok: true, userId: data.session.user.id };
      const { data: created, error } = await auth.signInAnonymously();
      if (error || !created.session) {
        console.error("Anonymous sign-in failed:", error?.message ?? "no session");
        return { ok: false, code: "session_unavailable" };
      }
      return { ok: true, userId: created.session.user.id };
    } catch (err) {
      console.error("Anonymous sign-in failed:", err);
      return { ok: false, code: "session_unavailable" };
    }
  }

  return {
    ensureSession() {
      inFlight ??= run().finally(() => {
        inFlight = null;
      });
      return inFlight;
    },
    async settled() {
      if (inFlight) await inFlight;
    },
  };
}
