import { notFound } from "next/navigation";
import AssociationBadge from "@/app/components/AssociationBadge";
import StatusPill from "@/app/components/StatusPill";
import associationsData from "@/data/associations.json";
import creaturesData from "@/data/creatures.json";
import type { Association, Creature } from "@/lib/types";
import styles from "./page.module.css";

const associations: Association[] = associationsData;
const creatures = creaturesData as Creature[];

export function generateStaticParams() {
  return creatures.map((c) => ({ creatureId: c.id }));
}

export default async function CreaturePage({
  params,
}: {
  params: Promise<{ creatureId: string }>;
}) {
  const { creatureId } = await params;
  const creature = creatures.find((c) => c.id === creatureId);
  if (!creature) notFound();

  const linked = creature.associationIds
    .map((id) => associations.find((a) => a.id === id))
    .filter((a): a is Association => a !== undefined);

  return (
    <>
      <h1>{creature.title}</h1>
      <p className={styles.meta}>
        {creature.format} · {creature.topic} <StatusPill status={creature.status} />
      </p>
      <p>{creature.summary}</p>
      <h2>Stitched from</h2>
      <ul className={styles.list}>
        {linked.map((a) => (
          <li key={a.id} className={styles.item}>
            <AssociationBadge association={a} size="lg" />
            <div>
              <strong>{a.displayName}</strong>
              <div className={styles.theme}>{a.theme}</div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
