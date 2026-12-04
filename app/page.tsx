import { Suspense } from "react";
import Localized from "./components/Localized";
import LogoutMessage from "./components/LogoutMessage";
import StateMessage from "./components/StateMessage";
import DegreeCard from "./components/DegreeCard";
import { ICONS } from "@/lib/copy";
import type { Locale } from "@/lib/i18n/config";
import type { Translate } from "@/lib/i18n/format";
import { getDegrees } from "@/lib/static-data";
import styles from "./page.module.css";

export default function Home() {
  return (
    <>
      <Suspense fallback={null}>
        <LogoutMessage />
      </Suspense>
      <h1>FrankenCampus</h1>
      {/* English in the static shell; the visitor's language streams in. */}
      <Localized>
        {(t, locale) => (
          <>
            <p>{t("home.intro")}</p>
            <DegreeList t={t} locale={locale} />
          </>
        )}
      </Localized>
    </>
  );
}

// Degrees come from data/degrees.json, so the list is part of the static page.
// Names and campus in the visitor's language (Phase 8, req 5.1).
function DegreeList({ t, locale }: { t: Translate; locale: Locale }) {
  const degrees = getDegrees(locale);
  if (degrees.length === 0) {
    return (
      <StateMessage icon={ICONS.emptyDegrees} title={t("empty.degrees.title")}>
        <p>{t("empty.degrees.body")}</p>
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
