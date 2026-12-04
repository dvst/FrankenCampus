import { getComments } from "@/lib/comments-queries";
import {
  authorPairIds,
  tagCounts,
  tagSummary,
  tagSummaryLabel,
  type CommentView,
  type TagCounts,
} from "@/lib/comment-view";
import { COMMENTS_COPY } from "@/lib/copy";
import { getViewer } from "@/lib/get-role";
import { getAssociations } from "@/lib/static-data";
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
  const viewer = await getViewer();
  const associations = getAssociations();
  const mine = authorPairIds(viewer.associationIds, associationIds);
  const mineAssociation = associations.find((a) => a.id === mine[0]);
  const isPairAuthor = viewer.role === "author" && mine.length > 0;
  const now = Date.now();
  const summary = comments !== null && tagSummary(tagCounts(comments)) !== "";

  return (
    <section className={styles.section} aria-labelledby="comments-heading">
      <h2 id="comments-heading">{COMMENTS_COPY.heading}</h2>
      <CommentForm
        creatureId={creatureId}
        nextStepAssociation={
          isPairAuthor && mineAssociation
            ? { id: mineAssociation.id, name: mineAssociation.name }
            : null
        }
      />
      {summary && (
        <TagSummary counts={tagCounts(comments ?? [])} />
      )}
      {comments === null ? (
        <p role="alert" className={styles.empty}>
          {COMMENTS_COPY.loadFailed}
        </p>
      ) : comments.length === 0 ? (
        <p className={styles.empty}>{COMMENTS_COPY.empty}</p>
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
            />
          ))}
        </ul>
      )}
    </section>
  );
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
export function TagSummary({ counts }: { counts: TagCounts }) {
  const text = tagSummary(counts);
  if (!text) return null;
  return (
    <p
      className={styles.summary}
      role="group"
      aria-label={`${COMMENTS_COPY.summaryPrefix} ${tagSummaryLabel(counts)}`}
    >
      {text}
    </p>
  );
}

export function CommentsFallback() {
  return (
    <SkeletonRegion label={COMMENTS_COPY.loading}>
      <SkeletonBlock width="10rem" height="1.4rem" />
      <SkeletonBlock width="100%" height="6rem" radius="10px" />
    </SkeletonRegion>
  );
}
