"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { postComment, postNextStep } from "@/app/actions/comments";
import {
  COMMENT_MAX,
  COMMENT_MIN,
  COMMENT_TAGS,
  type CommentTag,
} from "@/lib/comments";
import { COMMENT_TAG_ICONS } from "@/lib/copy";
import { tMessage } from "@/lib/i18n/format";
import { useT } from "./I18nProvider";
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
  const t = useT();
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
        setDone(nextStep ? t("comments.postedNextStep") : t("comments.posted"));
        setBody("");
        setTag(null);
      } else {
        setError(tMessage(t, result));
      }
    } catch {
      setError(t("comments.loadFailed"));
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
      aria-label={t("comments.formLabel")}
    >
      {!nextStep && (
        <fieldset className={styles.tags}>
          <legend className={styles.legend}>{t("comments.tagLegend")}</legend>
          {COMMENT_TAGS.map((tagId) => {
            const selected = tag === tagId;
            return (
              <button
                key={tagId}
                type="button"
                className={styles.chip}
                aria-pressed={selected}
                onClick={() => setTag(selected ? null : tagId)}
              >
                <span aria-hidden="true">{selected ? "✓" : COMMENT_TAG_ICONS[tagId]}</span>{" "}
                {t(`comments.tags.${tagId}`)}
              </button>
            );
          })}
        </fieldset>
      )}
      <label htmlFor={bodyId} className={styles.label}>
        {t("comments.bodyLabel")}
      </label>
      <textarea
        id={bodyId}
        className={styles.textarea}
        rows={3}
        maxLength={COMMENT_MAX}
        value={body}
        placeholder={t("comments.bodyPlaceholder")}
        aria-describedby={counterId}
        onChange={(e) => setBody(e.target.value)}
      />
      <p id={counterId} className={styles.counter}>
        {t("comments.counter", { length, max: COMMENT_MAX })}
        {length > 0 && length < COMMENT_MIN && ` · ${t("comments.tooShort")}`}
      </p>
      {nextStepAssociation && (
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={asNextStep}
            onChange={(e) => setAsNextStep(e.target.checked)}
          />{" "}
          {t("comments.nextStepToggle")}{" "}
          <span className={styles.help}>
            {t("comments.nextStepFor", { name: nextStepAssociation.name })}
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
            ? t("comments.posting")
            : nextStep
              ? t("comments.submitNextStep")
              : t("comments.submit")}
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
