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
import { getLocale, getT } from "@/lib/i18n/server";
import { contentLangFor, localizeCreature, needsTranslation } from "@/lib/i18n-data";
import { canRetryTranslation } from "@/lib/creature-translation";
import TranslationRequest from "@/app/components/TranslationRequest";
import VoteButton from "@/app/components/VoteButton";
import { hasReported } from "@/lib/reports";
import {
  getCreature,
  getVoteThreshold,
  getVotedCreatureIds,
} from "@/lib/queries";
import { CREATURES_CRUMB, HOME_CRUMB } from "@/lib/nav";
import Link from "next/link";
import DegreeChip from "@/app/components/DegreeChip";
import { getAssociations, getDegree, getDegreeChips } from "@/lib/static-data";
import { progressText } from "@/lib/progress";
import { displayAssociations } from "@/lib/creatures";
import styles from "./page.module.css";

// Server Actions take the timeout of the page that uses them: the lazy
// translation (app/actions/translation.ts) may make up to 3 model attempts,
// capped at 25 s by lib/creature-translation.ts.
export const maxDuration = 60;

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
  // All five queries only need the id, so they run in parallel (requirement 1.3).
  const [cached, threshold, votedIds, reported, t, locale] = await Promise.all([
    getCreature(creatureId),
    getVoteThreshold(),
    getVotedCreatureIds([creatureId]),
    hasReported(creatureId),
    getT(),
    getLocale(),
  ]);
  if (!cached) notFound();

  // Phase 8 (req 5.1, 5.3): the cached row is the same for every language;
  // the texts are shown in the visitor's language when a translation exists,
  // else in the language the creature was written in (marked with `lang`),
  // and a missing translation is requested once in the background.
  const creature = localizeCreature(cached, locale);
  const contentLang = contentLangFor(cached, locale);
  const retryTranslation =
    needsTranslation(cached, locale) && canRetryTranslation(cached.i18nAttempts ?? 0);
  const associations = getAssociations({ locale });
  const progress = progressText(creature.status, creature.votes, threshold, t);
  // Legacy creatures with 3 associations show only the first two (req 2.5).
  const shownIds = displayAssociations(creature);
  const linked = shownIds
    .map((id) => associations.find((a) => a.id === id))
    .filter((a): a is (typeof associations)[number] => a !== undefined);

  // Creatures are listed per degree, so the trail goes through the first one.
  const degree = creature.degreeIds
    .map((id) => getDegree(id, locale))
    .find((d) => d !== null);
  // Phase 8 (req 1.2): every degree of the creature as a chip, each linking
  // to that degree's creatures.
  const degreeChips = getDegreeChips(creature.degreeIds, locale);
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
            status={creature.status}
            t={t}
          />
        </ViewTransition>
      </AliveFlash>
      <h1 lang={contentLang}>{creature.title}</h1>
      {contentLang && (
        <p className={styles.meta}>
          {t("creaturePage.shownInOriginal", {
            language: t(contentLang === "es" ? "creaturePage.languageEs" : "creaturePage.languageEn"),
          })}
        </p>
      )}
      {retryTranslation && <TranslationRequest creatureId={creature.id} />}
      <p className={styles.meta}>
        {creature.format} <StatusPill status={creature.status} t={t} />
      </p>
      {degreeChips.length > 0 && (
        <ul className={styles.degrees} aria-label={t("creaturePage.degrees")}>
          {degreeChips.map((d) => (
            <li key={d.id}>
              <Link href={`/degrees/${d.id}`} className={styles.degreeLink}>
                <DegreeChip icon={d.icon} code={d.code} color={d.color} name={d.name} />
              </Link>
            </li>
          ))}
        </ul>
      )}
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
      <CreatureDetails
        creature={creature}
        associations={associations}
        contentLang={contentLang}
        t={t}
      />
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
