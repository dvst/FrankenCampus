import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { CreatureDetailSkeleton } from "@/app/components/Skeleton";
import AssociationBadge from "@/app/components/AssociationBadge";
import CreatureSprite from "@/app/components/CreatureSprite";
import StatusPill from "@/app/components/StatusPill";
import StatusStepper from "@/app/components/StatusStepper";
import ReportButton from "@/app/components/ReportButton";
import VoteButton from "@/app/components/VoteButton";
import { hasReported } from "@/lib/reports";
import {
  getCreature,
  getVoteThreshold,
  getVotedCreatureIds,
} from "@/lib/queries";
import { getAssociations } from "@/lib/static-data";
import { progressText } from "@/lib/progress";
import styles from "./page.module.css";

export default function CreaturePage({
  params,
}: {
  params: Promise<{ creatureId: string }>;
}) {
  return (
    <Suspense fallback={<CreatureDetailSkeleton />}>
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
  // All four queries only need the id, so they run in parallel (requirement 1.3).
  const [creature, threshold, votedIds, reported] = await Promise.all([
    getCreature(creatureId),
    getVoteThreshold(),
    getVotedCreatureIds([creatureId]),
    hasReported(creatureId),
  ]);
  if (!creature) notFound();

  const associations = getAssociations();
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
              <strong>{a.name}</strong>
              <div className={styles.theme}>{a.tagline}</div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
