"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { persistVote, toggledState, type VoteClient } from "@/lib/vote";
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

    const result = await persistVote(
      createClient() as unknown as VoteClient,
      creatureId,
      previous.voted,
    );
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
