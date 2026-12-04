import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import ActivityChart from "@/app/components/ActivityChart";
import AssociationBadge from "@/app/components/AssociationBadge";
import AssociationCreatureList, {
  type CreatureListItem,
} from "@/app/components/AssociationCreatureList";
import AssociationTabs from "@/app/components/AssociationTabs";
import AssociationWaiting from "@/app/components/AssociationWaiting";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import CreatureCard from "@/app/components/CreatureCard";
import { FeedSkeleton } from "@/app/components/Skeleton";
import { STATIC_T } from "@/app/components/Localized";
import StateMessage from "@/app/components/StateMessage";
import { normalizeText } from "@/lib/association-search";
import {
  associationStats,
  durationParts,
  type AnswerHealth,
  type AssociationStats,
} from "@/lib/association-stats";
import {
  getAssociationActivity,
  getAssociationNextSteps,
  type AssociationNextStep,
} from "@/lib/association-stats-queries";
import { relativeTime } from "@/lib/comment-view";
import { getCommentCounts } from "@/lib/comments-queries";
import { ICONS } from "@/lib/copy";
import { joinList, plural, type MessageKey, type Translate } from "@/lib/i18n/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { contentLangFor, localizeCreature } from "@/lib/i18n-data";
import { ASSOCIATIONS_CRUMB, HOME_CRUMB } from "@/lib/nav";
import {
  getCreaturesForAssociation,
  getMyVotedCreatureIds,
  getVoteThreshold,
} from "@/lib/queries";
import { getAssociations } from "@/lib/static-data";
import type { Association, Creature, CreatureStatus } from "@/lib/types";
import styles from "./page.module.css";

type Params = Promise<{ associationId: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const [{ associationId }, t] = await Promise.all([params, getT()]);
  const a = getAssociations().find((x) => x.id === associationId);
  return { title: t("meta.pageTitle", { page: a ? a.name : t("meta.association") }) };
}

// Phase 8, requirement 12: profile, activity and decisions in three columns
// on wide screens (one column on mobile, in that order). Every number comes
// from one association_activity() call (lib/association-stats-queries.ts).
export default function AssociationPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<FeedSkeleton t={STATIC_T} />}>
      <AssociationContent params={params} />
    </Suspense>
  );
}

/** Status order of the segmented bar and the status chips. */
const BAR_ORDER: readonly CreatureStatus[] = ["alive", "stitching", "voted", "proposed"];

function statusName(status: CreatureStatus, t: Translate): string {
  return t(`status.${status}.label` as MessageKey);
}

/** Title, topic and format in every language the creature has, normalised. */
function searchText(c: Creature): string {
  const versions = [c, ...Object.values(c.i18n ?? {})];
  return normalizeText(
    [...versions.flatMap((v) => [v.title, v.topic]), c.format].filter(Boolean).join(" "),
  );
}

async function AssociationContent({ params }: { params: Params }) {
  await io();
  const [{ associationId }, locale] = await Promise.all([params, getLocale()]);
  // Profile texts in the visitor's language (Phase 8, req 5.1).
  const all = getAssociations({ locale });
  const association = all.find((a) => a.id === associationId);
  if (!association) notFound();

  const [cachedFeed, activity, threshold, votedIds, t] = await Promise.all([
    getCreaturesForAssociation(association.id),
    getAssociationActivity(association.id),
    getVoteThreshold(),
    getMyVotedCreatureIds(),
    getT(),
  ]);
  const feed = cachedFeed.map((c) => ({
    ...localizeCreature(c, locale),
    contentLang: contentLangFor(c, locale),
  }));
  const ids = feed.map((c) => c.id);
  const [counts, nextSteps] = await Promise.all([
    getCommentCounts(ids).catch((err: unknown) => {
      console.error("Comment counts failed to load:", err);
      return null;
    }),
    getAssociationNextSteps(association.id, ids),
  ]);

  // After io(), so the buckets are computed per request, not in the shell.
  const stats = associationStats(activity.rows, activity.source);
  const byId = new Map(feed.map((c) => [c.id, c]));
  const items: CreatureListItem[] = feed.map((c, i) => ({
    id: c.id,
    status: c.status,
    text: searchText(cachedFeed[i]),
    card: (
      <CreatureCard
        creature={c}
        voted={votedIds.has(c.id)}
        threshold={threshold}
        commentCount={counts?.[c.id]}
        contentLang={c.contentLang}
        locale={locale}
        t={t}
        associations={all.filter((a) => c.associationIds.includes(a.id))}
      />
    ),
  }));

  return (
    <>
      <Breadcrumbs
        items={[HOME_CRUMB, ASSOCIATIONS_CRUMB, { label: association.name }]}
        t={t}
      />
      <div className={styles.layout}>
        <section className={styles.profile} aria-label={t("associationPage.profileLabel")}>
          <ProfileColumn association={association} stats={stats} t={t} />
        </section>
        <section className={styles.activity} aria-label={t("associationPage.activityLabel")}>
          <ActivityChart week={stats.week} month={stats.month} source={stats.source} />
          <AssociationTabs
            panels={{
              about: <AboutPanel association={association} t={t} />,
              creatures: (
                <AssociationCreatureList
                  items={items}
                  empty={
                    <StateMessage icon={ICONS.emptyAssociation} title={t("associationPage.emptyTitle")}>
                      <p>
                        {t("associationPage.emptyBody")}{" "}
                        <Link href={labHref(association.id)}>{t("associationPage.emptyLink")}</Link>.
                      </p>
                    </StateMessage>
                  }
                />
              ),
              "next-steps": (
                <NextStepsPanel steps={nextSteps} creatures={byId} t={t} />
              ),
            }}
          />
        </section>
        <aside className={styles.decisions} aria-label={t("associationPage.decisionsLabel")}>
          <HealthPanel health={stats.health} source={stats.source} t={t} />
          {/* Only for authors of this association; the persona streams in. */}
          <Suspense fallback={null}>
            <AssociationWaiting
              association={association}
              rows={activity.rows}
              source={activity.source}
              creatures={byId}
              associations={all}
              className={styles.panel}
              headingClassName={styles.panelTitle}
              t={t}
            />
          </Suspense>
        </aside>
      </div>
    </>
  );
}

function labHref(associationId: string): string {
  return `/lab?with=${encodeURIComponent(associationId)}`;
}

function ProfileColumn({
  association,
  stats,
  t,
}: {
  association: Association;
  stats: AssociationStats;
  t: Translate;
}) {
  const score = stats.broughtToLife;
  const segments = BAR_ORDER.filter((s) => score.byStatus[s] > 0);
  const barLabel = t("associationPage.score.barLabel", {
    list: joinList(
      t,
      BAR_ORDER.map((s) =>
        t("associationPage.score.segment", { status: statusName(s, t), count: score.byStatus[s] }),
      ),
    ),
  });
  return (
    <>
      <header className={styles.header}>
        <AssociationBadge association={association} size="lg" />
        <div>
          <h1 className={styles.title}>{association.name}</h1>
          <p className={styles.tagline}>{association.tagline}</p>
        </div>
      </header>
      <div className={styles.panel}>
        <h2 className={styles.panelTitle}>{t("associationPage.score.heading")}</h2>
        {score.total === 0 ? (
          <p className={styles.muted}>{t("associationPage.score.empty")}</p>
        ) : (
          <>
            <p className={styles.score}>{t("associationPage.score.pct", { pct: score.pct })}</p>
            <div className={styles.bar} role="img" aria-label={barLabel}>
              {segments.map((s) => (
                <span
                  key={s}
                  className={`${styles.segment} ${styles[`seg-${s}`]}`}
                  style={{ flexGrow: score.byStatus[s] }}
                />
              ))}
            </div>
            <p className={styles.muted}>
              {plural(t, "associationPage.score.summary", score.total, { alive: score.alive })}
            </p>
          </>
        )}
      </div>
      <dl className={styles.facts}>
        <dt>{t("associationPage.category")}</dt>
        <dd>
          <span className={styles.chip}>
            {t(`associationPage.categories.${association.category}` as MessageKey)}
          </span>
        </dd>
        <dt>{t("associationPage.whoJoins")}</dt>
        <dd>
          <span className={styles.chip}>{association.members}</span>
        </dd>
        <dt>{t("associationPage.whatWeDo")}</dt>
        <dd>
          <ul className={styles.chips}>
            {association.activities.map((x) => (
              <li key={x} className={styles.chip}>
                {x}
              </li>
            ))}
          </ul>
        </dd>
      </dl>
      <div className={styles.actions}>
        <a href="#creatures" className="comic-button">
          {t("associationPage.seeCreatures")}
        </a>
        <Link href={labHref(association.id)} className="comic-button comic-button-orange">
          {t("associationPage.openLab")}
        </Link>
      </div>
    </>
  );
}

function AboutPanel({ association, t }: { association: Association; t: Translate }) {
  return (
    <>
      <h3>{t("associationPage.about")}</h3>
      <p>{association.about}</p>
      <h3>{t("associationPage.whatWeDo")}</h3>
      <ul>
        {association.activities.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <h3>{t("associationPage.whoJoins")}</h3>
      <p>{association.members}</p>
      <h3>{t("associationPage.brings")}</h3>
      <p>{association.brings}</p>
    </>
  );
}

function NextStepsPanel({
  steps,
  creatures,
  t,
}: {
  steps: readonly AssociationNextStep[];
  creatures: ReadonlyMap<string, Creature & { contentLang?: string }>;
  t: Translate;
}) {
  const shown = steps.filter((s) => creatures.has(s.creatureId));
  if (shown.length === 0) return <p className={styles.muted}>{t("associationPage.nextSteps.empty")}</p>;
  return (
    <ul className={styles.steps}>
      {shown.map((step) => {
        const creature = creatures.get(step.creatureId)!;
        return (
          <li key={step.id} className={styles.step}>
            <p className={styles.stepOn}>
              <Link href={`/creatures/${creature.id}`} lang={creature.contentLang}>
                {t("associationPage.nextSteps.on", { title: creature.title })}
              </Link>{" "}
              <time dateTime={step.createdAt} className={styles.muted}>
                {relativeTime(step.createdAt, t)}
              </time>
            </p>
            <p className={styles.stepBody}>{step.body}</p>
          </li>
        );
      })}
    </ul>
  );
}

function HealthPanel({
  health,
  source,
  t,
}: {
  health: AnswerHealth;
  source: AssociationStats["source"];
  t: Translate;
}) {
  const answered = health.accepted + health.declined;
  const average =
    health.averageAnswerMs === null
      ? null
      : (() => {
          const { unit, count } = durationParts(health.averageAnswerMs);
          return plural(t, `associationPage.health.duration.${unit}`, count);
        })();
  return (
    <section className={styles.panel} aria-labelledby="health-h">
      <h2 id="health-h" className={styles.panelTitle}>
        {t("associationPage.health.heading")}
      </h2>
      {source === "basic" ? (
        <p className={styles.muted}>{t("associationPage.health.unavailable")}</p>
      ) : (
        <>
          <dl className={styles.health}>
            <div>
              <dt>{t("associationPage.health.average")}</dt>
              <dd className={styles.healthValue}>{average ?? t("associationPage.health.noAnswers")}</dd>
            </div>
            <div>
              <dt>{t("associationPage.health.accepted")}</dt>
              <dd className={styles.healthValue}>{health.accepted}</dd>
            </div>
            <div>
              <dt>{t("associationPage.health.declined")}</dt>
              <dd className={styles.healthValue}>{health.declined}</dd>
            </div>
          </dl>
          {answered > 0 && (
            <div
              className={styles.bar}
              role="img"
              aria-label={t("associationPage.health.answersLabel", {
                accepted: health.accepted,
                declined: health.declined,
              })}
            >
              {health.accepted > 0 && (
                <span className={`${styles.segment} ${styles["seg-alive"]}`} style={{ flexGrow: health.accepted }} />
              )}
              {health.declined > 0 && (
                <span className={`${styles.segment} ${styles["seg-declined"]}`} style={{ flexGrow: health.declined }} />
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
