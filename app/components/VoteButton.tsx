"use client";

import { useRef, useState } from "react";
import { voteAction } from "@/app/actions/creatures";
import { ensureSession } from "@/lib/supabase/ensure-session";
import {
  NO_SESSION_MESSAGE,
  VOTE_FAILED_MESSAGE,
  toggledState,
  type VoteResult,
} from "@/lib/vote";
import styles from "./VoteButton.module.css";

interface VoteButtonProps {
  creatureId: string;
  initialCount: number;
  initialVoted: boolean;
}

export default function VoteButton({
  creatureId,
  initialCount,
  initialVoted,
}: VoteButtonProps) {
  const [state, setState] = useState({
    count: initialCount,
    voted: initialVoted,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  async function onClick() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);

    const previous = state;
    setState(toggledState(previous));

    // The anonymous session is created lazily: wait for it only now (req 1.4).
    const session = await ensureSession();
    // The write runs in a Server Action so it can refresh the cached
    // creature lists after it succeeds (requirement 1.5).
    let result: VoteResult;
    if (!session.ok) {
      result = { ok: false, message: NO_SESSION_MESSAGE };
    } else {
      try {
        result = await voteAction(creatureId, previous.voted);
      } catch {
        result = { ok: false, message: VOTE_FAILED_MESSAGE };
      }
    }
    if (!result.ok) {
      setState(previous);
      setError(result.message);
    }
    busy.current = false;
    setPending(false);
  }

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={`${styles.button} ${state.voted ? styles.voted : ""}`}
        onClick={onClick}
        disabled={pending}
        aria-pressed={state.voted}
      >
        <span aria-hidden="true">▲</span> {state.voted ? "Voted" : "Vote"} ·{" "}
        {state.count}
      </button>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
