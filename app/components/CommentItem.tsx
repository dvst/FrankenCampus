import type { Association } from "@/lib/types";
import { relativeTime, type CommentView } from "@/lib/comment-view";
import { COMMENTS_COPY, COMMENT_TAG_COPY } from "@/lib/copy";
import AssociationBadge from "./AssociationBadge";
import HideCommentButton from "./HideCommentButton";
import styles from "./CommentItem.module.css";

/**
 * One comment: alias (never an id or email), tag, relative time and, for next
 * steps, the association badge and a highlighted style. The "Next step" label
 * is text, so the highlight never relies on colour alone.
 */
export default function CommentItem({
  comment,
  creatureId,
  association,
  canHide,
  now,
}: {
  comment: CommentView;
  creatureId: string;
  association?: Association;
  canHide: boolean;
  now?: number;
}) {
  const nextStep = comment.kind === "next_step";
  const tag = comment.tag ? COMMENT_TAG_COPY[comment.tag] : null;
  return (
    <li
      className={`${styles.item} ${nextStep ? styles.nextStep : ""}`}
      data-kind={comment.kind}
    >
      <div className={styles.head}>
        {nextStep && (
          <span className={styles.pin}>
            <span aria-hidden="true">📌</span> {COMMENTS_COPY.nextStepBadge}
          </span>
        )}
        {nextStep && association && (
          <AssociationBadge association={association} size="sm" />
        )}
        <strong className={styles.alias}>{comment.alias}</strong>
        {tag && (
          <span className={styles.tag}>
            <span aria-hidden="true">{tag.icon}</span> {tag.label}
          </span>
        )}
        <time
          className={styles.time}
          dateTime={comment.createdAt}
          suppressHydrationWarning
        >
          {relativeTime(comment.createdAt, now)}
        </time>
        {canHide && (
          <HideCommentButton commentId={comment.id} creatureId={creatureId} />
        )}
      </div>
      <p className={styles.body}>{comment.body}</p>
    </li>
  );
}
