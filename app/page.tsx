import DegreeCard from "./components/DegreeCard";
import degreesData from "@/data/degrees.json";
import type { Degree } from "@/lib/types";
import styles from "./page.module.css";

const degrees: Degree[] = degreesData;

export default function Home() {
  return (
    <>
      <h1>FrankenCampus</h1>
      <p>Pick your degree to see creatures.</p>
      <ul className={styles.list}>
        {degrees.map((degree) => (
          <li key={degree.id}>
            <DegreeCard degree={degree} />
          </li>
        ))}
      </ul>
    </>
  );
}
