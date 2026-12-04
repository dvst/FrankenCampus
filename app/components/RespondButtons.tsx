"use client";

import { useRef, useState } from "react";
import { stitchAction } from "@/app/actions/creatures";
import type { CreatureStatus } from "@/lib/types";
import { tMessage } from "@/lib/i18n/format";
import { STITCH_ERROR_KEYS } from "@/lib/respond";
import CelebrationMessage from "./CelebrationMessage";
import { useT } from "./I18nProvider";
import { useOncePerSession } from "./useOncePerSession";
import styles from "./RespondButtons.module.css";

type ResponseState = "accepted" | "declined" | "pending";

const STATE_KEYS = {
  accepted: "decision.accepted",
  declined: "decision.declined",
  pending: "author.pending",
} as const satisfies Record<ResponseState, string>;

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
  const t = useT();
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
      // The Server Action writes and expires the `creatures` cache tag; its
      // response already carries the re-rendered panel, so no router.refresh().
      const result = await stitchAction(creatureId, associationId, decision);
      if (!result.ok) {
        setState(previous);
        setError(tMessage(t, result));
        return;
      }
      if (decision === "accepted" && claimCelebration()) setCelebrate(true);
    } catch {
      setState(previous);
      setError(t(STITCH_ERROR_KEYS.stitch_failed));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <span className={`${styles.state} ${styles[state]}`}>
        {t(STATE_KEYS[state])}
      </span>
      <button
        type="button"
        className={styles.button}
        onClick={() => respond("accepted")}
        disabled={pending || !canRespond}
        aria-pressed={state === "accepted"}
      >
        {t("decision.accept")}
      </button>
      <button
        type="button"
        className={styles.button}
        onClick={() => respond("declined")}
        disabled={pending || !canRespond}
        aria-pressed={state === "declined"}
      >
        {t("decision.decline")}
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
