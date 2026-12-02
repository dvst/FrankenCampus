import Link from "next/link";
import type { Association, Creature } from "@/lib/types";
import { progressText } from "@/lib/progress";
import AssociationBadge from "./AssociationBadge";
import CreatureSprite from "./CreatureSprite";
import StatusPill from "./StatusPill";
import VoteButton from "./VoteButton";
import styles from "./CreatureCard.module.css";

export default function CreatureCard({
  creature,
  associations,
  voted,
  threshold,
}: {
  creature: Creature;
  associations: Association[];
  voted: boolean;
  threshold: number;
}) {
  const linked = creature.associationIds
    .map((id) => associations.find((a) => a.id === id))
    .filter((a): a is Association => a !== undefined);
  const progress = progressText(creature.status, creature.votes, threshold);

  return (
    <div className={styles.card}>
      <Link href={`/creatures/${creature.id}`} className={styles.link}>
        <div className={styles.sprite}>
          <CreatureSprite
            id={creature.id}
            associationIds={creature.associationIds}
            title={creature.title}
            size={64}
          />
        </div>
        <h2 className={styles.title}>{creature.title}</h2>
        <p className={styles.meta}>
          {creature.format} · {creature.topic}
        </p>
        <div className={styles.badges}>
          {linked.map((a) => (
            <AssociationBadge key={a.id} association={a} />
          ))}
        </div>
      </Link>
      <div className={styles.footer}>
        <VoteButton
          creatureId={creature.id}
          initialCount={creature.votes}
          initialVoted={voted}
        />
        <StatusPill status={creature.status} />
      </div>
      {progress && <p className={styles.progress}>{progress}</p>}
    </div>
  );
}
