import { io } from "next/cache";
import { Suspense } from "react";
import DegreeCard from "./components/DegreeCard";
import { getDegrees } from "@/lib/queries";
import styles from "./page.module.css";

export default function Home() {
  return (
    <>
      <h1>FrankenCampus</h1>
      <p>Pick your degree to see creatures.</p>
      <Suspense fallback={<p>Loading degrees…</p>}>
        <DegreeList />
      </Suspense>
    </>
  );
}

async function DegreeList() {
  await io();
  const degrees = await getDegrees();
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
