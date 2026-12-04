"use client";

import { useSyncExternalStore } from "react";
import { useT } from "./I18nProvider";
import styles from "./FirstVisitBanner.module.css";

// One-line demo hint on the first visit (Phase 7, requirement 1.7). Stays until
// dismissed; the choice is kept in localStorage inside try/catch, so with
// blocked storage it simply shows again next visit. On the server and during
// hydration the snapshot is "seen", so nothing flashes for returning visitors.
const KEY = "frankencampus:act-as-banner-seen";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
// Memory fallback for when storage throws, so Dismiss still works for the visit.
let seenInMemory = false;
function getSnapshot(): boolean {
  if (seenInMemory) return true;
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
function dismiss() {
  seenInMemory = true;
  try {
    window.localStorage.setItem(KEY, "1");
  } catch {
    // Storage blocked: the memory flag covers this visit.
  }
  listeners.forEach((l) => l());
}

export default function FirstVisitBanner() {
  const seen = useSyncExternalStore(subscribe, getSnapshot, () => true);
  const t = useT();
  if (seen) return null;
  return (
    <section aria-label={t("actAs.bannerLabel")} className={styles.banner}>
      <p className={styles.text}>{t("actAs.banner")}</p>
      <button type="button" className={styles.dismiss} onClick={dismiss}>
        {t("actAs.dismiss")}
      </button>
    </section>
  );
}
