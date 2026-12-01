import Link from "next/link";
import associationsData from "@/data/associations.json";
import type { Association, Creature } from "@/lib/types";
import AssociationBadge from "./AssociationBadge";
import StatusPill from "./StatusPill";
import styles from "./CreatureCard.module.css";

const associations: Association[] = associationsData;

export default function CreatureCard({ creature }: { creature: Creature }) {
  const linked = creature.associationIds
    .map((id) => associations.find((a) => a.id === id))
    .filter((a): a is Association => a !== undefined);

  return (
    <Link href={`/creatures/${creature.id}`} className={styles.card}>
      <h2 className={styles.title}>{creature.title}</h2>
      <p className={styles.meta}>
        {creature.format} · {creature.topic}
      </p>
      <div className={styles.badges}>
        {linked.map((a) => (
          <AssociationBadge key={a.id} association={a} />
        ))}
      </div>
      <div className={styles.footer}>
        <span>{creature.votes} votes</span>
        <StatusPill status={creature.status} />
      </div>
    </Link>
  );
}
