"use client";

import { useRef, useState } from "react";
import { hideComment } from "@/app/actions/comments";
import { COMMENTS_COPY } from "@/lib/copy";
import styles from "./CommentItem.module.css";

/** Author-only button: hides one comment for everyone (requirement 4.6). */
export default function HideCommentButton({
  commentId,
  creatureId,
}: {
  commentId: string;
  creatureId: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  async function onClick() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await hideComment(commentId, creatureId);
      // On success the server refreshes the page and the comment disappears.
      if (!result.ok) setError(result.message);
    } catch {
      setError(COMMENTS_COPY.hideFailed);
    }
    busy.current = false;
    setPending(false);
  }

  return (
    <span className={styles.hideWrap}>
      <button
        type="button"
        className={styles.hide}
        onClick={onClick}
        disabled={pending}
        aria-label={COMMENTS_COPY.hideLabel}
      >
        <span aria-hidden="true">🙈</span>{" "}
        {pending ? COMMENTS_COPY.hiding : COMMENTS_COPY.hide}
      </button>
      {error && (
        <span role="alert" className={styles.error}>
          {error}
        </span>
      )}
    </span>
  );
}
