import type { Metadata } from "next";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import DegreeCard from "@/app/components/DegreeCard";
import StateMessage from "@/app/components/StateMessage";
import { EMPTY_COPY } from "@/lib/copy";
import { CREATURES_CRUMB, HOME_CRUMB } from "@/lib/nav";
import { getDegrees } from "@/lib/static-data";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Creatures · FrankenCampus",
};

// Entry point of the "Creatures" menu item. Creatures are listed per degree
// (/degrees/[degreeId]), so this page is the degree picker for them. It only
// uses data/degrees.json, so it is fully static.
export default function CreaturesPage() {
  const degrees = getDegrees();
  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, { label: CREATURES_CRUMB.label }]} />
      <h1>Creatures</h1>
      <p>Pick a degree to see the creatures stitched for it.</p>
      {degrees.length === 0 ? (
        <StateMessage icon={EMPTY_COPY.degrees.icon} title={EMPTY_COPY.degrees.title}>
          <p>{EMPTY_COPY.degrees.body}</p>
        </StateMessage>
      ) : (
        <ul className={styles.list}>
          {degrees.map((degree) => (
            <li key={degree.id}>
              <DegreeCard degree={degree} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
