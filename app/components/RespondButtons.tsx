"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { CreatureStatus } from "@/lib/types";
import CelebrationMessage from "./CelebrationMessage";
import { useOncePerSession } from "./useOncePerSession";
import styles from "./RespondButtons.module.css";

type ResponseState = "accepted" | "declined" | "pending";

const STATE_LABELS: Record<ResponseState, string> = {
  accepted: "Accepted",
  declined: "Declined",
  pending: "Pending",
};

interface RespondButtonsProps {
  creatureId: string;
  associationId: string;
  status: CreatureStatus;
  initialState: ResponseState;
}

export default function RespondButtons({
  creatureId,
  associationId,
  status,
  initialState,
}: RespondButtonsProps) {
  const router = useRouter();
  const [state, setState] = useState<ResponseState>(initialState);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const claimCelebration = useOncePerSession("celebration");
  const busy = useRef(false);

  const canRespond = status === "voted" || status === "stitching";

  async function respond(decision: "accepted" | "declined") {
    if (busy.current || !canRespond || state === decision) return;
    busy.current = true;
    setPending(true);
    setError(null);

    const previous = state;
    setState(decision);

    try {
      const { error: rpcError } = await createClient().rpc(
        "respond_to_creature",
        {
          creature_id: creatureId,
          association_id: associationId,
          decision,
        },
      );
      if (rpcError) {
        setState(previous);
        setError("Couldn't save your response. Try again.");
        return;
      }
      if (decision === "accepted" && claimCelebration()) setCelebrate(true);
      router.refresh();
    } catch {
      setState(previous);
      setError("Couldn't save your response. Try again.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <span className={`${styles.state} ${styles[state]}`}>
        {STATE_LABELS[state]}
      </span>
      <button
        type="button"
        className={styles.button}
        onClick={() => respond("accepted")}
        disabled={pending || !canRespond}
        aria-pressed={state === "accepted"}
      >
        Accept
      </button>
      <button
        type="button"
        className={styles.button}
        onClick={() => respond("declined")}
        disabled={pending || !canRespond}
        aria-pressed={state === "declined"}
      >
        Decline
      </button>
      {celebrate && (
        <CelebrationMessage
          kind="approved"
          onDismiss={() => setCelebrate(false)}
        />
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </>
  );
}
