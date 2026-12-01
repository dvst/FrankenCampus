import DegreeCard from "./components/DegreeCard";
import { getDegrees } from "@/lib/queries";
import styles from "./page.module.css";
export const instant = false;

export default async function Home() {
  const degrees = await getDegrees();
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
