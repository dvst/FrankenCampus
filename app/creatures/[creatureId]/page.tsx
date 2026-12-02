import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import CardSkeleton from "@/app/components/CardSkeleton";
import AssociationBadge from "@/app/components/AssociationBadge";
import CreatureSprite from "@/app/components/CreatureSprite";
import StatusPill from "@/app/components/StatusPill";
import StatusStepper from "@/app/components/StatusStepper";
import ReportButton from "@/app/components/ReportButton";
import VoteButton from "@/app/components/VoteButton";
import { hasReported } from "@/lib/reports";
import {
  getAssociations,
  getCreature,
  getVoteThreshold,
  getVotedCreatureIds,
} from "@/lib/queries";
import { progressText } from "@/lib/progress";
import styles from "./page.module.css";

export default function CreaturePage({
  params,
}: {
  params: Promise<{ creatureId: string }>;
}) {
  return (
    <Suspense fallback={<CardSkeleton count={1} label="Loading creature…" />}>
      <CreatureContent params={params} />
    </Suspense>
  );
}

async function CreatureContent({
  params,
}: {
  params: Promise<{ creatureId: string }>;
}) {
  await io();
  const { creatureId } = await params;
  const creature = await getCreature(creatureId);
  if (!creature) notFound();

  const [associations, threshold, votedIds, reported] = await Promise.all([
    getAssociations(),
    getVoteThreshold(),
    getVotedCreatureIds([creature.id]),
    hasReported(creature.id),
  ]);
  const progress = progressText(creature.status, creature.votes, threshold);
  const linked = associations.filter((a) =>
    creature.associationIds.includes(a.id),
  );

  return (
    <>
      <CreatureSprite
        id={creature.id}
        associationIds={creature.associationIds}
        title={creature.title}
        size={160}
        alive={creature.status === "alive"}
      />
      <h1>{creature.title}</h1>
      <p className={styles.meta}>
        {creature.format} · {creature.topic} <StatusPill status={creature.status} />
      </p>
      <StatusStepper status={creature.status} />
      <p>{creature.summary}</p>
      <VoteButton
        creatureId={creature.id}
        initialCount={creature.votes}
        initialVoted={votedIds.has(creature.id)}
      />
      <ReportButton creatureId={creature.id} initialReported={reported} />
      {progress && <p className={styles.meta}>{progress}</p>}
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
