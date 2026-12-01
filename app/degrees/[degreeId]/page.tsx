import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import Link from "next/link";
import CreatureCard from "@/app/components/CreatureCard";
import {
  getAssociations,
  getCreaturesForDegree,
  getDegree,
  getVoteThreshold,
  getVotedCreatureIds,
} from "@/lib/queries";
import styles from "./page.module.css";

export default function DegreePage({
  params,
}: {
  params: Promise<{ degreeId: string }>;
}) {
  return (
    <Suspense fallback={<p>Loading creatures…</p>}>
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
  const { degreeId } = await params;
  const degree = await getDegree(degreeId);
  if (!degree) notFound();

  const [feed, associations, threshold] = await Promise.all([
    getCreaturesForDegree(degree.id),
    getAssociations(),
    getVoteThreshold(),
  ]);
  const votedIds = await getVotedCreatureIds(feed.map((c) => c.id));

  return (
    <>
      <h1>{degree.name}</h1>
      {feed.length === 0 ? (
        <div className={styles.empty}>
          <p>No creatures here yet. The lab is quiet for now.</p>
          <Link href="/">Pick another degree</Link>
        </div>
      ) : (
        <ul className={styles.list}>
          {feed.map((c) => (
            <li key={c.id}>
              <CreatureCard
                creature={c}
                voted={votedIds.has(c.id)}
                threshold={threshold}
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
