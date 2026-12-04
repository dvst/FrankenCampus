import Link from "next/link";
import type { Association } from "@/lib/types";
import AssociationBadge from "./AssociationBadge";
import styles from "./AssociationGrid.module.css";

// The cards of the /associations page (requirement 5.2). No hooks, so the
// page renders it as the static fallback and AssociationBrowser renders it
// with the search results (Phase 8, requirement 11).
export default function AssociationGrid({ associations }: { associations: readonly Association[] }) {
  return (
    <ul className={styles.list}>
      {associations.map((a) => (
        <li key={a.id} className={styles.card}>
          <div className={styles.head}>
            <AssociationBadge association={a} size="lg" />
            <h2 className={styles.name}>
              <Link href={`/associations/${a.id}`} className={styles.link}>
                {a.name}
              </Link>
            </h2>
          </div>
          <p className={styles.tagline}>{a.tagline}</p>
          <p className={styles.about}>{a.about}</p>
        </li>
      ))}
    </ul>
  );
}
