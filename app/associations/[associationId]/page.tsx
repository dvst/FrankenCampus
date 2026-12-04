import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import AssociationBadge from "@/app/components/AssociationBadge";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import CreatureCard from "@/app/components/CreatureCard";
import { FeedSkeleton } from "@/app/components/Skeleton";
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
  const { associationId } = await params;
  const a = getAssociations().find((x) => x.id === associationId);
  return { title: `${a ? a.name : "Association"} · FrankenCampus` };
}

// Requirement 5.3: full profile plus that association's creatures.
export default function AssociationPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <AssociationContent params={params} />
    </Suspense>
  );
}

async function AssociationContent({ params }: { params: Params }) {
  await io();
  const { associationId } = await params;
  const all = getAssociations();
  const association = all.find((a) => a.id === associationId);
  if (!association) notFound();

  const [feed, threshold, votedIds] = await Promise.all([
    getCreaturesForAssociation(association.id),
    getVoteThreshold(),
    getMyVotedCreatureIds(),
  ]);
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
      />
      <header className={styles.header}>
        <AssociationBadge association={association} size="lg" />
        <div>
          <h1 className={styles.title}>{association.name}</h1>
          <p className={styles.tagline}>{association.tagline}</p>
        </div>
      </header>
      <section aria-labelledby="about-h">
        <h2 id="about-h">About</h2>
        <p>{association.about}</p>
      </section>
      <section aria-labelledby="do-h">
        <h2 id="do-h">What we do</h2>
        <ul>
          {association.activities.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="who-h">
        <h2 id="who-h">Who joins</h2>
        <p>{association.members}</p>
      </section>
      <section aria-labelledby="bring-h">
        <h2 id="bring-h">What we bring to creatures</h2>
        <p>{association.brings}</p>
      </section>
      <section aria-labelledby="creatures-h">
        <h2 id="creatures-h">Creatures with {association.name}</h2>
        {feed.length === 0 ? (
          <StateMessage icon="🧪" title="No creatures yet">
            <p>
              Nobody has stitched this association yet.{" "}
              <Link href="/lab">Be the first in the lab</Link>.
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
