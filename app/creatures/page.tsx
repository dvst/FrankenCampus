import type { Metadata } from "next";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import DegreeCard from "@/app/components/DegreeCard";
import Localized from "@/app/components/Localized";
import StateMessage from "@/app/components/StateMessage";
import { ICONS } from "@/lib/copy";
import { getT } from "@/lib/i18n/server";
import { CREATURES_CRUMB, HOME_CRUMB, currentCrumb } from "@/lib/nav";
import type { Translate } from "@/lib/i18n/format";
import { getDegrees } from "@/lib/static-data";
import type { Degree } from "@/lib/types";
import styles from "./page.module.css";

// Title in the active language (Phase 8, requirement 5.5).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("meta.pageTitle", { page: t("meta.creatures") }) };
}

// Entry point of the "Creatures" menu item. Creatures are listed per degree
// (/degrees/[degreeId]), so this page is the degree picker for them. It only
// uses data/degrees.json; the English version is the static shell and the
// visitor's language streams in.
export default function CreaturesPage() {
  return (
    <Localized>
      {(t, locale) => (
        <DegreeIndex t={t} degrees={getDegrees(locale)} />
      )}
    </Localized>
  );
}

function DegreeIndex({ t, degrees }: { t: Translate; degrees: Degree[] }) {
  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, currentCrumb(CREATURES_CRUMB)]} t={t} />
      <h1>{t("creaturesPage.heading")}</h1>
      <p>{t("creaturesPage.intro")}</p>
      {degrees.length === 0 ? (
        <StateMessage icon={ICONS.emptyDegrees} title={t("empty.degrees.title")}>
          <p>{t("empty.degrees.body")}</p>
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
