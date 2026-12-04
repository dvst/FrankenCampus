import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import Link from "next/link";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import { FeedSkeleton } from "@/app/components/Skeleton";
import StateMessage from "@/app/components/StateMessage";
import CreatureCard from "@/app/components/CreatureCard";
import {
  getCreaturesForDegree,
  getMyVotedCreatureIds,
  getVoteThreshold,
} from "@/lib/queries";
import { getCommentCounts } from "@/lib/comments-queries";
import { STATIC_T } from "@/app/components/Localized";
import { ICONS } from "@/lib/copy";
import { getLocale, getT } from "@/lib/i18n/server";
import { contentLangFor, localizeCreature } from "@/lib/i18n-data";
import { CREATURES_CRUMB, HOME_CRUMB } from "@/lib/nav";
import DegreeChip from "@/app/components/DegreeChip";
import { getAssociations, getDegree, getDegreeChip } from "@/lib/static-data";
import styles from "./page.module.css";

export default function DegreePage({
  params,
}: {
  params: Promise<{ degreeId: string }>;
}) {
  return (
    <Suspense fallback={<FeedSkeleton t={STATIC_T} />}>
      <DegreeContent params={params} />
    </Suspense>
  );
}

async function DegreeContent({
  params,
}: {
  params: Promise<{ degreeId: string }>;
}) {
  await io();
  const [{ degreeId }, locale] = await Promise.all([params, getLocale()]);
  const degree = getDegree(degreeId, locale);
  if (!degree) notFound();

  const chip = getDegreeChip(degree.id, locale);
  const associations = getAssociations({ locale });
  // Independent queries run in parallel (requirement 1.3). The user's votes
  // are loaded without the feed ids so they don't wait for the feed. The
  // cached feed is the same for every language; each creature is shown in
  // the visitor's language afterwards (Phase 8, req 5.1).
  const [cachedFeed, threshold, votedIds, t] = await Promise.all([
    getCreaturesForDegree(degree.id),
    getVoteThreshold(),
    getMyVotedCreatureIds(),
    getT(),
  ]);
  const feed = cachedFeed.map((c) => ({
    ...localizeCreature(c, locale),
    contentLang: contentLangFor(c, locale),
  }));
  // One grouped query for the whole list. A failure only hides the counts.
  let counts: Record<string, number> | null = null;
  try {
    counts = await getCommentCounts(feed.map((c) => c.id));
  } catch (err) {
    console.error("Comment counts failed to load:", err);
  }

  return (
    <>
      <Breadcrumbs
        items={[HOME_CRUMB, CREATURES_CRUMB, { label: degree.name }]}
        t={t}
      />
      <h1 className={styles.heading}>
        {chip && (
          <DegreeChip
            icon={chip.icon}
            code={chip.code}
            color={chip.color}
            name={chip.name}
            size="lg"
            decorative
          />
        )}
        {degree.name}
      </h1>
      {feed.length === 0 ? (
        <StateMessage icon={ICONS.emptyFeed} title={t("empty.feed.title")}>
          <p>{t("empty.feed.body")}</p>
          <p>
            <Link href="/lab">{t("empty.feed.propose")}</Link> ·{" "}
            <Link href="/">{t("empty.feed.otherDegree")}</Link>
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
                associations={associations.filter((a) =>
                  c.associationIds.includes(a.id),
                )}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
