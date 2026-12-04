import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import AssociationBadge from "@/app/components/AssociationBadge";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import CreatureCard from "@/app/components/CreatureCard";
import { FeedSkeleton } from "@/app/components/Skeleton";
import { STATIC_T } from "@/app/components/Localized";
import { ICONS } from "@/lib/copy";
import { getLocale, getT } from "@/lib/i18n/server";
import { contentLangFor, localizeCreature } from "@/lib/i18n-data";
import StateMessage from "@/app/components/StateMessage";
import { getCommentCounts } from "@/lib/comments-queries";
import {
  getCreaturesForAssociation,
  getMyVotedCreatureIds,
  getVoteThreshold,
} from "@/lib/queries";
import { ASSOCIATIONS_CRUMB, HOME_CRUMB } from "@/lib/nav";
import { getAssociations } from "@/lib/static-data";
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

// Requirement 5.3: full profile plus that association's creatures.
export default function AssociationPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<FeedSkeleton t={STATIC_T} />}>
      <AssociationContent params={params} />
    </Suspense>
  );
}

async function AssociationContent({ params }: { params: Params }) {
  await io();
  const [{ associationId }, locale] = await Promise.all([params, getLocale()]);
  // Profile texts in the visitor's language (Phase 8, req 5.1).
  const all = getAssociations({ locale });
  const association = all.find((a) => a.id === associationId);
  if (!association) notFound();

  const [cachedFeed, threshold, votedIds, t] = await Promise.all([
    getCreaturesForAssociation(association.id),
    getVoteThreshold(),
    getMyVotedCreatureIds(),
    getT(),
  ]);
  const feed = cachedFeed.map((c) => ({
    ...localizeCreature(c, locale),
    contentLang: contentLangFor(c, locale),
  }));
  let counts: Record<string, number> | null = null;
  try {
    counts = await getCommentCounts(feed.map((c) => c.id));
  } catch (err) {
    console.error("Comment counts failed to load:", err);
  }

  return (
    <>
      <Breadcrumbs
        items={[HOME_CRUMB, ASSOCIATIONS_CRUMB, { label: association.name }]}
        t={t}
      />
      <header className={styles.header}>
        <AssociationBadge association={association} size="lg" />
        <div>
          <h1 className={styles.title}>{association.name}</h1>
          <p className={styles.tagline}>{association.tagline}</p>
        </div>
      </header>
      <section aria-labelledby="about-h">
        <h2 id="about-h">{t("associationPage.about")}</h2>
        <p>{association.about}</p>
      </section>
      <section aria-labelledby="do-h">
        <h2 id="do-h">{t("associationPage.whatWeDo")}</h2>
        <ul>
          {association.activities.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="who-h">
        <h2 id="who-h">{t("associationPage.whoJoins")}</h2>
        <p>{association.members}</p>
      </section>
      <section aria-labelledby="bring-h">
        <h2 id="bring-h">{t("associationPage.brings")}</h2>
        <p>{association.brings}</p>
      </section>
      <section aria-labelledby="creatures-h">
        <h2 id="creatures-h">
          {t("associationPage.creaturesWith", { name: association.name })}
        </h2>
        {feed.length === 0 ? (
          <StateMessage icon={ICONS.emptyAssociation} title={t("associationPage.emptyTitle")}>
            <p>
              {t("associationPage.emptyBody")}{" "}
              <Link href="/lab">{t("associationPage.emptyLink")}</Link>.
            </p>
          </StateMessage>
        ) : (
          <ul className={styles.list}>
            {feed.map((c) => (
              <li key={c.id}>
                <CreatureCard
                  creature={c}
                  voted={votedIds.has(c.id)}
                  threshold={threshold}
                  commentCount={counts?.[c.id]}
                  contentLang={c.contentLang}
                  locale={locale}
                  t={t}
                  associations={all.filter((a) =>
                    c.associationIds.includes(a.id),
                  )}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
