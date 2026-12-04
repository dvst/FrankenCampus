import { Suspense } from "react";
import LogoutMessage from "./components/LogoutMessage";
import StateMessage from "./components/StateMessage";
import DegreeCard from "./components/DegreeCard";
import { EMPTY_COPY } from "@/lib/copy";
import { getDegrees } from "@/lib/static-data";
import styles from "./page.module.css";

export default function Home() {
  return (
    <>
      <Suspense fallback={null}>
        <LogoutMessage />
      </Suspense>
      <h1>FrankenCampus</h1>
      <p>Pick your degree to see creatures.</p>
      <DegreeList />
    </>
  );
}

// Degrees come from data/degrees.json, so the list is part of the static page.
function DegreeList() {
  const degrees = getDegrees();
  if (degrees.length === 0) {
    return (
      <StateMessage icon={EMPTY_COPY.degrees.icon} title={EMPTY_COPY.degrees.title}>
        <p>{EMPTY_COPY.degrees.body}</p>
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
