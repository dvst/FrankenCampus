"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { postComment, postNextStep } from "@/app/actions/comments";
import {
  COMMENT_MAX,
  COMMENT_MIN,
  COMMENT_TAGS,
  type CommentTag,
} from "@/lib/comments";
import { COMMENTS_COPY, COMMENT_TAG_COPY } from "@/lib/copy";
import styles from "./CommentForm.module.css";

/**
 * New comment form. The "Post as next step" toggle appears only when the
 * viewer acts as an author of one of the creature's pair associations
 * (`nextStepAssociation`); the server and the database re-check that role.
 */
export default function CommentForm({
  creatureId,
  nextStepAssociation,
}: {
  creatureId: string;
  nextStepAssociation?: { id: string; name: string } | null;
}) {
  const uid = useId();
  const [body, setBody] = useState("");
  const [tag, setTag] = useState<CommentTag | null>(null);
  const [asNextStep, setAsNextStep] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const busy = useRef(false);

  const length = body.trim().length;
  const valid = length >= COMMENT_MIN && length <= COMMENT_MAX;
  const nextStep = asNextStep && !!nextStepAssociation;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy.current || !valid) return;
    busy.current = true;
    setPending(true);
    setError(null);
    setDone(null);
    try {
      const result =
        nextStep && nextStepAssociation
          ? await postNextStep(creatureId, nextStepAssociation.id, body)
          : await postComment(creatureId, body, tag);
      if (result.ok) {
        setDone(nextStep ? COMMENTS_COPY.postedNextStep : COMMENTS_COPY.posted);
        setBody("");
        setTag(null);
      } else {
        setError(result.message);
      }
    } catch {
      setError(COMMENTS_COPY.loadFailed);
    }
    busy.current = false;
    setPending(false);
  }

  const bodyId = `${uid}-body`;
  const counterId = `${uid}-counter`;
  return (
    <form
      className={styles.form}
      onSubmit={onSubmit}
      aria-label={COMMENTS_COPY.formLabel}
    >
      {!nextStep && (
        <fieldset className={styles.tags}>
          <legend className={styles.legend}>{COMMENTS_COPY.tagLegend}</legend>
          {COMMENT_TAGS.map((t) => {
            const copy = COMMENT_TAG_COPY[t];
            const selected = tag === t;
            return (
              <button
                key={t}
                type="button"
                className={styles.chip}
                aria-pressed={selected}
                onClick={() => setTag(selected ? null : t)}
              >
                <span aria-hidden="true">{selected ? "✓" : copy.icon}</span>{" "}
                {copy.label}
              </button>
            );
          })}
        </fieldset>
      )}
      <label htmlFor={bodyId} className={styles.label}>
        {COMMENTS_COPY.bodyLabel}
      </label>
      <textarea
        id={bodyId}
        className={styles.textarea}
        rows={3}
        maxLength={COMMENT_MAX}
        value={body}
        placeholder={COMMENTS_COPY.bodyPlaceholder}
        aria-describedby={counterId}
        onChange={(e) => setBody(e.target.value)}
      />
      <p id={counterId} className={styles.counter}>
        {length}/{COMMENT_MAX} {COMMENTS_COPY.counterSuffix}
        {length > 0 && length < COMMENT_MIN && ` · ${COMMENTS_COPY.tooShort}`}
      </p>
      {nextStepAssociation && (
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={asNextStep}
            onChange={(e) => setAsNextStep(e.target.checked)}
          />{" "}
          {COMMENTS_COPY.nextStepToggle}{" "}
          <span className={styles.help}>
            ({COMMENTS_COPY.nextStepAs} {nextStepAssociation.name}.{" "}
            {COMMENTS_COPY.nextStepHelp})
          </span>
        </label>
      )}
      <div className={styles.actions}>
        <button
          type="submit"
          className={styles.submit}
          disabled={pending || !valid}
        >
          {pending
            ? COMMENTS_COPY.posting
            : nextStep
              ? COMMENTS_COPY.submitNextStep
              : COMMENTS_COPY.submit}
        </button>
      </div>
      <div aria-live="polite" className={styles.messages}>
        {done && <p className={styles.done}>{done}</p>}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
