import Link from "next/link";
import { getDegreeMeta } from "@/lib/static-data";
import type { Degree } from "@/lib/types";
import DegreeChip from "./DegreeChip";
import styles from "./DegreeCard.module.css";

// Entry of the degree index (home and /creatures), where the visitor picks
// which degree's creatures to see. Phase 8 (req 1.2): the degree chip sits
// before the name; it is decorative because the name is written next to it.
export default function DegreeCard({ degree }: { degree: Degree }) {
  const meta = getDegreeMeta(degree.id);
  return (
    <Link href={`/degrees/${degree.id}`} className={styles.card}>
      <h2 className={styles.name}>
        {meta && (
          <DegreeChip
            icon={meta.icon}
            code={meta.code}
            color={meta.color}
            name={degree.name}
            decorative
          />
        )}
        <span>{degree.name}</span>
      </h2>
      <p className={styles.campus}>{degree.campus}</p>
    </Link>
  );
}
