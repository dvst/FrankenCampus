import type { Association } from "@/lib/types";
import {
  commentDisplayName,
  relativeTime,
  type CommentAuthor,
  type CommentView,
} from "@/lib/comment-view";
import { COMMENT_TAG_ICONS } from "@/lib/copy";
import type { Translate } from "@/lib/i18n/format";
import AssociationBadge from "./AssociationBadge";
import DegreeChip from "./DegreeChip";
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
  personaAssociation,
  canHide,
  now,
  t,
}: {
  comment: CommentView;
  creatureId: string;
  /** Association of a next step. */
  association?: Association;
  /** Association of an author persona ("<Association> team"). */
  personaAssociation?: Association;
  canHide: boolean;
  now?: number;
  /** Active t() from the server (getT). */
  t: Translate;
}) {
  const nextStep = comment.kind === "next_step";
  // Comments cached before Phase 8 have no author: show them as legacy.
  const author: CommentAuthor = comment.author ?? { kind: "legacy", label: comment.alias };
  const tag = comment.tag;
  return (
    <li
      className={`${styles.item} ${nextStep ? styles.nextStep : ""}`}
      data-kind={comment.kind}
    >
      <div className={styles.head}>
        {nextStep && (
          <span className={styles.pin}>
            <span aria-hidden="true">📌</span> {t("comments.nextStepBadge")}
          </span>
        )}
        {nextStep && association && (
          <AssociationBadge association={association} size="sm" />
        )}
        {author.kind === "student" && (
          <DegreeChip
            icon={author.icon}
            code={author.code}
            color={author.color}
            name={author.degreeName}
          />
        )}
        {/* Author persona: one badge, unless the next-step badge already shows it. */}
        {author.kind === "author" &&
          personaAssociation &&
          !(nextStep && association?.id === personaAssociation.id) && (
            <AssociationBadge association={personaAssociation} size="sm" />
          )}
        <strong className={styles.alias}>{commentDisplayName(author, t)}</strong>
        {tag && (
          <span className={styles.tag}>
            <span aria-hidden="true">{COMMENT_TAG_ICONS[tag]}</span> {t(`comments.tags.${tag}`)}
          </span>
        )}
        <time
          className={styles.time}
          dateTime={comment.createdAt}
          suppressHydrationWarning
        >
          {relativeTime(comment.createdAt, t, now)}
        </time>
        {canHide && (
          <HideCommentButton commentId={comment.id} creatureId={creatureId} />
        )}
      </div>
      <p className={styles.body}>{comment.body}</p>
    </li>
  );
}
