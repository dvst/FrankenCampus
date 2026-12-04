import { ViewTransition } from "react";
import Link from "next/link";
import {
  CREATURE_MORPH_CLASS,
  creatureTransitionName,
} from "@/lib/view-transition";
import type { Association, Creature } from "@/lib/types";
import { progressText } from "@/lib/progress";
import { displayAssociations } from "@/lib/creatures";
import { commentCountLabel } from "@/lib/comment-view";
import AssociationBadge from "./AssociationBadge";
import CreatureDrawing from "./Creature";
import CreatureDetails from "./CreatureDetails";
import StatusStepper from "./StatusStepper";
import VoteButton from "./VoteButton";
import styles from "./CreatureCard.module.css";

export default function CreatureCard({
  creature,
  associations,
  voted,
  threshold,
  commentCount,
}: {
  creature: Creature;
  associations: Association[];
  voted: boolean;
  threshold: number;
  /** Visible comments; omitted when counts are unavailable. */
  commentCount?: number;
}) {
  const linked = displayAssociations(creature)
    .map((id) => associations.find((a) => a.id === id))
    .filter((a): a is Association => a !== undefined);
  const progress = progressText(creature.status, creature.votes, threshold);

  return (
    <div className={styles.card}>
      <Link href={`/creatures/${creature.id}`} className={styles.link}>
        <div className={styles.sprite}>
          <ViewTransition
            name={creatureTransitionName(creature.id)}
            share={CREATURE_MORPH_CLASS}
            default="none"
          >
            <CreatureDrawing
              id={creature.id}
              associationIds={creature.associationIds}
              name={creature.title}
              size={64}
            />
          </ViewTransition>
        </div>
        <h2 className={styles.title}>{creature.title}</h2>
        <p className={styles.meta}>{creature.format}</p>
        <CreatureDetails
          creature={creature}
          associations={associations}
          variant="card"
        />
        <div className={styles.badges}>
          {linked.map((a) => (
            <AssociationBadge key={a.id} association={a} />
          ))}
        </div>
      </Link>
      {/* Outside the link: each stage is its own focusable tooltip trigger. */}
      <StatusStepper status={creature.status} compact />
      <div className={styles.footer}>
        <VoteButton
          creatureId={creature.id}
          initialCount={creature.votes}
          initialVoted={voted}
        />
        {commentCount !== undefined && (
          <Link
            href={`/creatures/${creature.id}#comments-heading`}
            className={styles.comments}
          >
            <span aria-hidden="true">💬</span> {commentCountLabel(commentCount)}
          </Link>
        )}
      </div>
      {progress && <p className={styles.progress}>{progress}</p>}
    </div>
  );
}
