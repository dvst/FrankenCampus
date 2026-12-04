import { ViewTransition } from "react";
import Link from "next/link";
import {
  CREATURE_MORPH_CLASS,
  creatureTransitionName,
} from "@/lib/view-transition";
import type { Association, ContentLocale, Creature } from "@/lib/types";
import { getDegreeChips } from "@/lib/static-data";
import { progressText } from "@/lib/progress";
import { displayAssociations } from "@/lib/creatures";
import { commentCountLabel } from "@/lib/comment-view";
import type { Translate } from "@/lib/i18n/format";
import AssociationBadge from "./AssociationBadge";
import DegreeChip from "./DegreeChip";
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
  contentLang,
  locale = "en",
  t,
}: {
  creature: Creature;
  associations: Association[];
  voted: boolean;
  threshold: number;
  /** Visible comments; omitted when counts are unavailable. */
  commentCount?: number;
  /** Language of the creature texts when it differs from the page (not translated yet). */
  contentLang?: string;
  /** Active language, for the degree names (Phase 8, req 1.2). */
  locale?: ContentLocale;
  /** Active t() from the server page (getT). */
  t: Translate;
}) {
  const linked = displayAssociations(creature)
    .map((id) => associations.find((a) => a.id === id))
    .filter((a): a is Association => a !== undefined);
  const degrees = getDegreeChips(creature.degreeIds ?? [], locale);
  const progress = progressText(creature.status, creature.votes, threshold, t);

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
              status={creature.status}
              t={t}
            />
          </ViewTransition>
        </div>
        <h2 className={styles.title} lang={contentLang}>
          {creature.title}
        </h2>
        <p className={styles.meta}>{creature.format}</p>
        <CreatureDetails
          creature={creature}
          associations={associations}
          variant="card"
          contentLang={contentLang}
          t={t}
        />
        {degrees.length > 0 && (
          <div className={styles.degrees}>
            {degrees.map((d) => (
              <DegreeChip key={d.id} icon={d.icon} code={d.code} color={d.color} name={d.name} />
            ))}
          </div>
        )}
        <div className={styles.badges}>
          {linked.map((a) => (
            <AssociationBadge key={a.id} association={a} />
          ))}
        </div>
      </Link>
      {/* Outside the link: each stage is its own focusable tooltip trigger. */}
      <StatusStepper status={creature.status} compact t={t} />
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
            <span aria-hidden="true">💬</span> {commentCountLabel(commentCount, t)}
          </Link>
        )}
      </div>
      {progress && <p className={styles.progress}>{progress}</p>}
    </div>
  );
}
