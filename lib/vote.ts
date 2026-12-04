// Vote toggle logic used by VoteButton (optimistic state) and by the vote
// Server Action in app/actions/creatures.ts (the write). Kept free of React
// and Next.js so it can be unit tested.

import type { LocalizedMessage, MessageKey } from "./i18n/format";

export type VoteState = { count: number; voted: boolean };

export type VoteErrorCode = "invalid_input" | "no_session" | "vote_failed";
export type VoteResult =
  | { ok: true }
  | ({ ok: false; code: VoteErrorCode } & LocalizedMessage);

// Minimal slice of the Supabase client used here. The write runs on the
// server, so the user comes from `getUser()`, which verifies the token with
// Supabase Auth instead of trusting the cookie contents.
export interface VoteClient {
  auth: {
    getUser(): Promise<{
      data: { user: { id: string } | null };
    }>;
  };
  from(table: "votes"): {
    insert(row: { user_id: string; creature_id: string }): PromiseLike<{
      error: { code?: string; message: string } | null;
    }>;
    delete(): {
      eq(
        column: string,
        value: string,
      ): {
        eq(
          column: string,
          value: string,
        ): PromiseLike<{ error: { code?: string; message: string } | null }>;
      };
    };
  };
}

// Dictionary keys of the messages (Phase 8, requirement 5): the UI translates them.
export const NO_SESSION_MESSAGE: MessageKey = "errors.vote.no_session";
export const VOTE_FAILED_MESSAGE: MessageKey = "errors.vote.vote_failed";

export function voteError(code: VoteErrorCode): VoteResult {
  return {
    ok: false,
    code,
    messageKey: code === "no_session" ? NO_SESSION_MESSAGE : VOTE_FAILED_MESSAGE,
  };
}

// State shown immediately after a click.
export function toggledState(state: VoteState): VoteState {
  return state.voted
    ? { count: Math.max(0, state.count - 1), voted: false }
    : { count: state.count + 1, voted: true };
}

// Persists the change. `currentlyVoted` is the state before the click.
export async function persistVote(
  client: VoteClient,
  creatureId: string,
  currentlyVoted: boolean,
): Promise<VoteResult> {
  try {
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) return voteError("no_session");
    const userId = user.id;

    const votes = client.from("votes");
    if (currentlyVoted) {
      const { error } = await votes
        .delete()
        .eq("creature_id", creatureId)
        .eq("user_id", userId);
      if (error) return voteError("vote_failed");
    } else {
      const { error } = await votes.insert({
        user_id: userId,
        creature_id: creatureId,
      });
      // 23505: the vote already exists, which is the state we wanted.
      if (error && error.code !== "23505") {
        return voteError("vote_failed");
      }
    }
    return { ok: true };
  } catch {
    return voteError("vote_failed");
  }
}
