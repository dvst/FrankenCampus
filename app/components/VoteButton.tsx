"use client";

import { useRef, useState } from "react";
import { voteAction } from "@/app/actions/creatures";
import { ensureSession } from "@/lib/supabase/ensure-session";
import { shouldBounce } from "@/lib/motion";
import { toggledState, voteError, type VoteResult } from "@/lib/vote";
import { tMessage } from "@/lib/i18n/format";
import { useT } from "./I18nProvider";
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
  const t = useT();
  const [state, setState] = useState({
    count: initialCount,
    voted: initialVoted,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [bouncing, setBouncing] = useState(false);
  const busy = useRef(false);

  async function onClick() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    setBouncing(false);

    const previous = state;
    setState(toggledState(previous));

    // The anonymous session is created lazily: wait for it only now (req 1.4).
    const session = await ensureSession();
    // The write runs in a Server Action so it can refresh the cached
    // creature lists after it succeeds (requirement 1.5).
    let result: VoteResult;
    if (!session.ok) {
      result = voteError("no_session");
    } else {
      try {
        result = await voteAction(creatureId, previous.voted);
      } catch {
        result = voteError("vote_failed");
      }
    }
    if (!result.ok) {
      setState(previous);
      setError(tMessage(t, result));
    }
    // Key-moment motion (requirement 7.4): bounce only once the server
    // confirmed a new vote; removing a vote just clears the class.
    setBouncing(shouldBounce(previous.voted, result));
    busy.current = false;
    setPending(false);
  }

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={[
          styles.button,
          state.voted ? styles.voted : "",
          bouncing ? styles.bounce : "",
        ].join(" ")}
        onClick={onClick}
        onAnimationEnd={() => setBouncing(false)}
        disabled={pending}
        aria-pressed={state.voted}
      >
        <span aria-hidden="true">▲</span> {state.voted ? t("creature.voted") : t("creature.vote")} ·{" "}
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
