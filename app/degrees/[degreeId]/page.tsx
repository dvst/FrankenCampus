import { notFound } from "next/navigation";
import Link from "next/link";
import CreatureCard from "@/app/components/CreatureCard";
import degreesData from "@/data/degrees.json";
import creaturesData from "@/data/creatures.json";
import type { Creature, Degree } from "@/lib/types";
import styles from "./page.module.css";

const degrees: Degree[] = degreesData;
const creatures = creaturesData as Creature[];

export function generateStaticParams() {
  return degrees.map((d) => ({ degreeId: d.id }));
}

export default async function DegreePage({
  params,
}: {
  params: Promise<{ degreeId: string }>;
}) {
  const { degreeId } = await params;
  const degree = degrees.find((d) => d.id === degreeId);
  if (!degree) notFound();

  const feed = creatures.filter((c) => c.degreeIds.includes(degree.id));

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
              <CreatureCard creature={c} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
