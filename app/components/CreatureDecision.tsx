"use client";

import { useId, useRef, useState } from "react";
import { decideAction } from "@/app/actions/decision";
import {
  DECISION_STATE_ICONS,
  decisionAnnouncement,
  decisionButtonLabel,
} from "@/lib/copy";
import { tMessage } from "@/lib/i18n/format";
import { COMMENT_MAX } from "@/lib/comments";
import {
  runDecision,
  statusLabel,
  type DecisionView,
  type PairAnswer,
} from "@/lib/decision";
import { isOpenForResponses } from "@/lib/role";
import type { Association, CreatureStatus } from "@/lib/types";
import AssociationBadge from "./AssociationBadge";
import { useT } from "./I18nProvider";
import CelebrationMessage from "./CelebrationMessage";
import { useOncePerSession } from "./useOncePerSession";
import styles from "./CreatureDecision.module.css";

// Accept / Decline for one creature (Phase 8, requirement 8). Everyone sees
// both associations' answers; only `eligibleAssociationIds` (authors of one
// of the pair's associations, decided on the server) get buttons and the
// optional next-step note. Props are generic so the association profile page
// can reuse it for "Waiting for your answer".
//
// The answer shows at once (runDecision), then the server's view replaces it,
// or the previous one comes back if the write fails. decideAction expires the
// `creatures` tag, so its response re-renders the page in place (status pill,
// stepper, drawing); new props are picked up below.

export type CreatureDecisionProps = {
  creatureId: string;
  status: CreatureStatus;
  /** The creature's pair, in display order. */
  associations: readonly Association[];
  answers: readonly PairAnswer[];
  /** Pair associations the viewer may answer for (empty: read only). */
  eligibleAssociationIds: readonly string[];
  /** Heading level, so the box fits the page it is on. */
  headingLevel?: 2 | 3;
  /** Heading text instead of "Association answers" (e.g. the creature title in a list). */
  heading?: string;
};

function viewFrom(status: CreatureStatus, answers: readonly PairAnswer[]): DecisionView {
  return { status, answers: answers.map((a) => ({ ...a })) };
}

export default function CreatureDecision({
  creatureId,
  status,
  associations,
  answers,
  eligibleAssociationIds,
  headingLevel = 2,
  heading,
}: CreatureDecisionProps) {
  const t = useT();
  const baseId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const busyRef = useRef(false);
  const [view, setView] = useState<DecisionView>(() => viewFrom(status, answers));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const claimCelebration = useOncePerSession("celebration");

  // New server props (after this or any other write) replace the local view,
  // except while our own write is in flight.
  const propsKey = JSON.stringify([status, answers]);
  const [syncedKey, setSyncedKey] = useState(propsKey);
  if (propsKey !== syncedKey && busyId === null) {
    setSyncedKey(propsKey);
    setView(viewFrom(status, answers));
  }

  const open = isOpenForResponses(view.status);
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const nameOf = (id: string) => associations.find((a) => a.id === id)?.name ?? id;

  async function decide(associationId: string, decision: "accepted" | "declined") {
    if (busyRef.current || !open) return;
    const current = view.answers.find((a) => a.associationId === associationId);
    if (current?.state === decision) return;
    busyRef.current = true;
    setBusyId(associationId);
    setError(null);
    setAnnouncement("");
    const note = decision === "accepted" ? (notes[associationId] ?? "").trim() || null : null;
    try {
      const result = await runDecision(
        view,
        { creatureId, associationId, decision, note },
        decideAction,
        setView,
      );
      if (!result.ok) {
        setError(tMessage(t, result));
        return;
      }
      setAnnouncement(
        [
          decisionAnnouncement(
            nameOf(associationId),
            decision,
            statusLabel(result.view.status, t),
            t,
          ),
          result.noteError ? t(result.noteError) : null,
        ]
          .filter(Boolean)
          .join(" "),
      );
      if (result.notePosted) setNotes((n) => ({ ...n, [associationId]: "" }));
      if (decision === "accepted" && claimCelebration()) setCelebrate(true);
      // The buttons go away once the creature stops taking answers: keep
      // keyboard focus in the box instead of losing it to the page.
      if (!isOpenForResponses(result.view.status)) headingRef.current?.focus();
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  }

  const eligibleHere = eligibleAssociationIds.length > 0;

  return (
    <section className={styles.box} aria-labelledby={`${baseId}-heading`}>
      <Heading id={`${baseId}-heading`} ref={headingRef} tabIndex={-1} className={styles.heading}>
        {heading ?? t("decision.heading")}
      </Heading>
      <ul className={styles.list}>
        {view.answers.map((answer) => {
          const association = associations.find((a) => a.id === answer.associationId);
          if (!association) return null;
          const stateIcon = DECISION_STATE_ICONS[answer.state];
          const stateLabel = t(`decision.${answer.state}`);
          const canAnswer = open && eligibleAssociationIds.includes(association.id);
          const busy = busyId === association.id;
          const noteId = `${baseId}-note-${association.id}`;
          return (
            <li key={association.id} className={styles.item}>
              <div className={styles.row}>
                <AssociationBadge association={association} size="sm" />
                <span className={styles.name}>{association.name}</span>
                <span className={`${styles.state} ${styles[answer.state]}`}>
                  <span aria-hidden="true">{stateIcon}</span> {stateLabel}
                </span>
              </div>
              {canAnswer && (
                <div className={styles.controls}>
                  <div className={styles.buttons}>
                    {(["accepted", "declined"] as const).map((decision) => (
                      <button
                        key={decision}
                        type="button"
                        className={`${styles.button} ${decision === "accepted" ? styles.accept : ""}`}
                        aria-label={decisionButtonLabel(decision, association.name, t)}
                        aria-pressed={answer.state === decision}
                        aria-disabled={busyId !== null || undefined}
                        onClick={() => decide(association.id, decision)}
                      >
                        {busy
                          ? t("decision.saving")
                          : decision === "accepted"
                            ? t("decision.accept")
                            : t("decision.decline")}
                      </button>
                    ))}
                  </div>
                  <label htmlFor={noteId} className={styles.label}>
                    {t("decision.noteLabel")}
                  </label>
                  <textarea
                    id={noteId}
                    className={styles.textarea}
                    rows={2}
                    maxLength={COMMENT_MAX}
                    placeholder={t("decision.notePlaceholder")}
                    aria-describedby={`${noteId}-help`}
                    value={notes[association.id] ?? ""}
                    onChange={(e) =>
                      setNotes((n) => ({ ...n, [association.id]: e.target.value }))
                    }
                  />
                  <p id={`${noteId}-help`} className={styles.help}>
                    {t("decision.noteHelp")}
                    {answer.state !== "pending" ? ` ${t("decision.answered")}` : ""}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {view.status === "alive" ? (
        <p className={styles.hint}>{t("decision.aliveHint")}</p>
      ) : open && !eligibleHere ? (
        <p className={styles.hint}>{t("decision.othersHint")}</p>
      ) : null}
      <p role="status" className={styles.srOnly}>
        {announcement}
      </p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {celebrate && (
        <CelebrationMessage kind="approved" onDismiss={() => setCelebrate(false)} />
      )}
    </section>
  );
}
