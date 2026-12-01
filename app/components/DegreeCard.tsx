import Link from "next/link";
import type { Degree } from "@/lib/types";
import styles from "./DegreeCard.module.css";

export default function DegreeCard({ degree }: { degree: Degree }) {
  return (
    <Link href={`/degrees/${degree.id}`} className={styles.card}>
      <h2 className={styles.name}>{degree.name}</h2>
      <p className={styles.campus}>{degree.campus}</p>
    </Link>
  );
}
