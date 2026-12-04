import { Suspense, ViewTransition } from "react";
import {
  CREATURE_MORPH_CLASS,
  creatureTransitionName,
} from "@/lib/view-transition";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { CreatureDetailSkeleton } from "@/app/components/Skeleton";
import AliveFlash from "@/app/components/AliveFlash";
import AssociationBadge from "@/app/components/AssociationBadge";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import Comments, { CommentsFallback } from "@/app/components/Comments";
import Creature from "@/app/components/Creature";
import CreatureDetails from "@/app/components/CreatureDetails";
import StatusPill from "@/app/components/StatusPill";
import StatusStepper from "@/app/components/StatusStepper";
import NextStep, { NextStepFallback } from "@/app/components/NextStep";
import ReportButton from "@/app/components/ReportButton";
import CreatureDecisionSection from "@/app/components/CreatureDecisionSection";
import { STATIC_T } from "@/app/components/Localized";
import { getT } from "@/lib/i18n/server";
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
import { displayAssociations } from "@/lib/creatures";
import styles from "./page.module.css";

export default function CreaturePage({
  params,
}: {
  params: Promise<{ creatureId: string }>;
}) {
  return (
    <Suspense fallback={<CreatureDetailSkeleton t={STATIC_T} />}>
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
  const [creature, threshold, votedIds, reported, t] = await Promise.all([
    getCreature(creatureId),
    getVoteThreshold(),
    getVotedCreatureIds([creatureId]),
    hasReported(creatureId),
    getT(),
  ]);
  if (!creature) notFound();

  const associations = getAssociations();
  const progress = progressText(creature.status, creature.votes, threshold, t);
  // Legacy creatures with 3 associations show only the first two (req 2.5).
  const shownIds = displayAssociations(creature);
  const linked = shownIds
    .map((id) => associations.find((a) => a.id === id))
    .filter((a): a is (typeof associations)[number] => a !== undefined);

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
        t={t}
      />
      {/* Key moment (requirement 7.4): an alive creature flashes once when
          its page is shown, and when it turns alive while the page is open. */}
      <AliveFlash status={creature.status} flashOnMount>
        <ViewTransition
          name={creatureTransitionName(creature.id)}
          share={CREATURE_MORPH_CLASS}
          default="none"
        >
          <Creature
            id={creature.id}
            associationIds={creature.associationIds}
            name={creature.title}
            size={160}
            t={t}
          />
        </ViewTransition>
      </AliveFlash>
      <h1>{creature.title}</h1>
      <p className={styles.meta}>
        {creature.format} <StatusPill status={creature.status} t={t} />
      </p>
      <StatusStepper status={creature.status} t={t} />
      {/* Phase 8 (req 8): both answers for everyone, Accept / Decline for
          authors of the pair, right here. The viewer lookup streams in. */}
      <Suspense fallback={null}>
        <CreatureDecisionSection
          creatureId={creature.id}
          status={creature.status}
          associations={linked}
        />
      </Suspense>
      {/* Role-aware wording streams in; students see the same text at once. */}
      <Suspense fallback={<NextStepFallback status={creature.status} t={t} />}>
        <NextStep
          status={creature.status}
          associationIds={creature.associationIds}
        />
      </Suspense>
      <CreatureDetails creature={creature} associations={associations} t={t} />
      <VoteButton
        creatureId={creature.id}
        initialCount={creature.votes}
        initialVoted={votedIds.has(creature.id)}
      />
      <ReportButton creatureId={creature.id} initialReported={reported} />
      {progress && <p className={styles.meta}>{progress}</p>}
      <h2>{t("creaturePage.stitchedFrom")}</h2>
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
      {/* Comments (Phase 7, requirement 4.1); the viewer's role streams in. */}
      <Suspense fallback={<CommentsFallback t={t} />}>
        <Comments
          creatureId={creature.id}
          associationIds={creature.associationIds}
        />
      </Suspense>
    </>
  );
}
