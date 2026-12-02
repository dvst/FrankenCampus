import { io } from "next/cache";
import { Suspense } from "react";
import CardSkeleton from "./components/CardSkeleton";
import StateMessage from "./components/StateMessage";
import DegreeCard from "./components/DegreeCard";
import { getDegrees } from "@/lib/queries";
import styles from "./page.module.css";

export default function Home() {
  return (
    <>
      <h1>FrankenCampus</h1>
      <p>Pick your degree to see creatures.</p>
      <Suspense fallback={<CardSkeleton label="Loading degrees…" />}>
        <DegreeList />
      </Suspense>
    </>
  );
}

async function DegreeList() {
  await io();
  const degrees = await getDegrees();
  if (degrees.length === 0) {
    return (
      <StateMessage icon="🧟" title="No degrees yet">
        <p>The campus is empty for now. Check back soon.</p>
      </StateMessage>
    );
  }
  return (
    <ul className={styles.list}>
      {degrees.map((degree) => (
        <li key={degree.id}>
          <DegreeCard degree={degree} />
        </li>
      ))}
    </ul>
  );
}
