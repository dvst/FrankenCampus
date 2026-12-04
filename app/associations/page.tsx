import type { Metadata } from "next";
import Link from "next/link";
import AssociationBadge from "@/app/components/AssociationBadge";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import Localized from "@/app/components/Localized";
import { getT } from "@/lib/i18n/server";
import { ASSOCIATIONS_CRUMB, HOME_CRUMB, currentCrumb } from "@/lib/nav";
import type { Translate } from "@/lib/i18n/format";
import { getAssociations } from "@/lib/static-data";
import type { Association } from "@/lib/types";
import styles from "./page.module.css";

// Title in the active language (Phase 8, requirement 5.5).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("meta.pageTitle", { page: t("meta.associations") }) };
}

// Requirement 5.2. Only uses data/associations.json (Spanish profile texts
// from data/i18n, Phase 8 req 5.1); the English version is the static shell
// and the visitor's language streams in.
export default function AssociationsPage() {
  return (
    <Localized>
      {(t, locale) => (
        <AssociationList t={t} associations={getAssociations({ locale })} />
      )}
    </Localized>
  );
}

function AssociationList({ t, associations }: { t: Translate; associations: Association[] }) {
  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, currentCrumb(ASSOCIATIONS_CRUMB)]} t={t} />
      <h1>{t("associationsPage.heading")}</h1>
      <p>{t("associationsPage.intro")}</p>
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
