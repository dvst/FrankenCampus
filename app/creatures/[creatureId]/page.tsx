import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { CreatureDetailSkeleton } from "@/app/components/Skeleton";
import AliveFlash from "@/app/components/AliveFlash";
import AssociationBadge from "@/app/components/AssociationBadge";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import CreatureSprite from "@/app/components/CreatureSprite";
import StatusPill from "@/app/components/StatusPill";
import StatusStepper from "@/app/components/StatusStepper";
import NextStep, { NextStepFallback } from "@/app/components/NextStep";
import ReportButton from "@/app/components/ReportButton";
import StitchAction from "@/app/components/StitchAction";
import VoteButton from "@/app/components/VoteButton";
import { hasReported } from "@/lib/reports";
import {
  getCreature,
  getVoteThreshold,
  getVotedCreatureIds,
} from "@/lib/queries";
import { CREATURES_CRUMB, HOME_CRUMB } from "@/lib/nav";
import { getAssociations, getDegree } from "@/lib/static-data";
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

  // Creatures are listed per degree, so the trail goes through the first one.
  const degree = creature.degreeIds
    .map((id) => getDegree(id))
    .find((d) => d !== null);
  return (
    <>
      <Breadcrumbs
        items={[
          HOME_CRUMB,
          CREATURES_CRUMB,
          ...(degree ? [{ label: degree.name, href: `/degrees/${degree.id}` }] : []),
          { label: creature.title },
        ]}
      />
      {/* Key moment (requirement 7.4): an alive creature flashes once when
          its page is shown, and when it turns alive while the page is open. */}
      <AliveFlash status={creature.status} flashOnMount>
        <CreatureSprite
          id={creature.id}
          associationIds={creature.associationIds}
          title={creature.title}
          size={160}
        />
      </AliveFlash>
      <h1>{creature.title}</h1>
      <p className={styles.meta}>
        {creature.format} · {creature.topic} <StatusPill status={creature.status} />
      </p>
      <StatusStepper status={creature.status} />
      {/* Role-aware wording streams in; students see the same text at once. */}
      <Suspense fallback={<NextStepFallback status={creature.status} />}>
        <NextStep
          status={creature.status}
          associationIds={creature.associationIds}
        />
      </Suspense>
      <p>{creature.summary}</p>
      <VoteButton
        creatureId={creature.id}
        initialCount={creature.votes}
        initialVoted={votedIds.has(creature.id)}
      />
      <ReportButton creatureId={creature.id} initialReported={reported} />
      {/* Author-only action (requirement 4.3); its role lookup streams in. */}
      <Suspense fallback={null}>
        <div className={styles.actions}>
          <StitchAction
            creatureId={creature.id}
            status={creature.status}
            associationIds={creature.associationIds}
          />
        </div>
      </Suspense>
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
