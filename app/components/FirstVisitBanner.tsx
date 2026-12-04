"use client";

import { useSyncExternalStore } from "react";
import { createDismissedFlag } from "../../lib/dismissible";
import { startTour } from "../../lib/tour";
import { useT } from "./I18nProvider";
import styles from "./FirstVisitBanner.module.css";

// First-visit demo tip (Phase 7, requirement 1.7), a dismissible toast at the
// bottom left since Phase 8 (requirement 3.5). It offers the onboarding tour
// and stays away once dismissed or once the tour starts: the choice is kept in
// localStorage inside try/catch (lib/dismissible.ts), so with blocked storage
// it simply shows again next visit. It never takes focus. On the server and
// during hydration the snapshot is "dismissed", so nothing flashes for
// returning visitors.
export const firstVisitToast = createDismissedFlag("frankencampus:act-as-banner-seen");

export default function FirstVisitBanner() {
  const dismissed = useSyncExternalStore(
    firstVisitToast.subscribe,
    firstVisitToast.isDismissed,
    () => true,
  );
  const t = useT();
  if (dismissed) return null;

  function takeTour() {
    firstVisitToast.dismiss();
    startTour();
  }

  return (
    <section aria-label={t("actAs.bannerLabel")} className={styles.toast}>
      <p className={styles.text} role="status">
        {t("actAs.banner")}
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.tour} onClick={takeTour}>
          {t("actAs.takeTour")}
        </button>
        <button
          type="button"
          className={styles.dismiss}
          aria-label={t("actAs.dismissLabel")}
          onClick={firstVisitToast.dismiss}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
    </section>
  );
}
