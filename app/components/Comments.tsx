import { getComments } from "@/lib/comments-queries";
import {
  authorPairIds,
  tagCounts,
  tagSummary,
  tagSummaryLabel,
  type CommentView,
  type TagCounts,
} from "@/lib/comment-view";
import { getViewer } from "@/lib/get-role";
import type { Translate } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/config";
import { getLocale, getT } from "@/lib/i18n/server";
import { getAssociations, getDegree } from "@/lib/static-data";
import type { Association } from "@/lib/types";
import CommentForm from "./CommentForm";
import CommentItem from "./CommentItem";
import { SkeletonBlock, SkeletonRegion } from "./Skeleton";
import styles from "./Comments.module.css";

/**
 * Comments section below the contributions (requirement 4.1). Visible comments
 * come from a cached read tagged per creature; next steps are pinned first.
 * The viewer's role is read on the server, so render this inside <Suspense>.
 * Only authors of one of the pair's associations get the "Post as next step"
 * toggle and the hide buttons; the server and RLS re-check every write.
 */
export default async function Comments({
  creatureId,
  associationIds,
}: {
  creatureId: string;
  associationIds: readonly string[];
}) {
  let comments: CommentView[] | null = null;
  try {
    comments = await getComments(creatureId);
  } catch (err) {
    console.error("Comments failed to load:", err);
  }
  const [viewer, t, locale] = await Promise.all([getViewer(), getT(), getLocale()]);
  const associations = getAssociations({ locale });
  // The cached comments carry English degree names; the chip title follows
  // the visitor's language (Phase 8, req 5.1). Comment bodies stay as written.
  if (comments && locale !== "en") {
    comments = comments.map((c) => withDegreeName(c, locale));
  }
  const mine = authorPairIds(viewer.associationIds, associationIds);
  const mineAssociation = associations.find((a) => a.id === mine[0]);
  const isPairAuthor = viewer.role === "author" && mine.length > 0;
  const now = Date.now();
  const summary = comments !== null && tagSummary(tagCounts(comments), t) !== "";

  return (
    <section className={styles.section} aria-labelledby="comments-heading">
      <h2 id="comments-heading">{t("comments.heading")}</h2>
      <CommentForm
        creatureId={creatureId}
        nextStepAssociation={
          isPairAuthor && mineAssociation
            ? { id: mineAssociation.id, name: mineAssociation.name }
            : null
        }
      />
      {summary && (
        <TagSummary counts={tagCounts(comments ?? [])} t={t} />
      )}
      {comments === null ? (
        <p role="alert" className={styles.empty}>
          {t("comments.loadFailed")}
        </p>
      ) : comments.length === 0 ? (
        <p className={styles.empty}>{t("comments.empty")}</p>
      ) : (
        <ul className={styles.list}>
          {comments.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              creatureId={creatureId}
              association={associations.find((a) => a.id === c.associationId)}
              personaAssociation={personaAssociationOf(c, associations)}
              canHide={isPairAuthor}
              now={now}
              t={t}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function withDegreeName(comment: CommentView, locale: Locale): CommentView {
  const author = comment.author;
  if (author?.kind !== "student") return comment;
  const name = getDegree(author.degreeId, locale)?.name;
  return name ? { ...comment, author: { ...author, degreeName: name } } : comment;
}

/** The association an author persona wrote for, shown as a badge (req 7.3). */
function personaAssociationOf(
  comment: CommentView,
  associations: readonly Association[],
): Association | undefined {
  const author = comment.author;
  if (author?.kind !== "author") return undefined;
  return associations.find((a) => a.id === author.associationId);
}

/** "5 like · 2 don't · 1 idea": icons plus text, with a spoken label. */
export function TagSummary({ counts, t }: { counts: TagCounts; t: Translate }) {
  const text = tagSummary(counts, t);
  if (!text) return null;
  return (
    <p
      className={styles.summary}
      role="group"
      aria-label={t("comments.summaryLabel", { summary: tagSummaryLabel(counts, t) })}
    >
      {text}
    </p>
  );
}

export function CommentsFallback({ t }: { t: Translate }) {
  return (
    <SkeletonRegion label={t("comments.loading")}>
      <SkeletonBlock width="10rem" height="1.4rem" />
      <SkeletonBlock width="100%" height="6rem" radius="10px" />
    </SkeletonRegion>
  );
}
