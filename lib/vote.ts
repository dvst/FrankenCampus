// Vote toggle logic used by VoteButton. Kept free of React so it can be unit tested.

export type VoteState = { count: number; voted: boolean };

export type VoteResult = { ok: true } | { ok: false; message: string };

// Minimal slice of the Supabase client used here.
export interface VoteClient {
  auth: {
    getSession(): Promise<{
      data: { session: { user: { id: string } } | null };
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

export const NO_SESSION_MESSAGE = "Voting isn't available right now. Reload and try again.";
export const VOTE_FAILED_MESSAGE = "Couldn't save your vote. Try again.";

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
      data: { session },
    } = await client.auth.getSession();
    if (!session) return { ok: false, message: NO_SESSION_MESSAGE };
    const userId = session.user.id;

    const votes = client.from("votes");
    if (currentlyVoted) {
      const { error } = await votes
        .delete()
        .eq("creature_id", creatureId)
        .eq("user_id", userId);
      if (error) return { ok: false, message: VOTE_FAILED_MESSAGE };
    } else {
      const { error } = await votes.insert({
        user_id: userId,
        creature_id: creatureId,
      });
      // 23505: the vote already exists, which is the state we wanted.
      if (error && error.code !== "23505") {
        return { ok: false, message: VOTE_FAILED_MESSAGE };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, message: VOTE_FAILED_MESSAGE };
  }
}
