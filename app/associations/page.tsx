import type { Metadata } from "next";
import Link from "next/link";
import AssociationBadge from "@/app/components/AssociationBadge";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import { ASSOCIATIONS_CRUMB, HOME_CRUMB } from "@/lib/nav";
import { getAssociations } from "@/lib/static-data";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Associations · FrankenCampus",
};

// Requirement 5.2. Only uses data/associations.json, so it is fully static.
export default function AssociationsPage() {
  const associations = getAssociations();
  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, { label: ASSOCIATIONS_CRUMB.label }]} />
      <h1>Associations</h1>
      <p>Get to know the associations before you stitch two of them together.</p>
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
    </>
  );
}
