"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useT } from "./I18nProvider";
import styles from "./AssociationProfile.module.css";

// About · Creatures · Next steps on the association page (Phase 8,
// requirement 12.1). WAI-ARIA tabs with automatic activation: one tab stop,
// arrows move and select, Home/End jump to the ends. Panels are rendered on
// the server and only hidden here, so switching sends no request.
//
// A link to #creatures (the "See creatures" button) or #next-steps selects
// that tab and scrolls to it.

export const ASSOCIATION_TABS = ["about", "creatures", "next-steps"] as const;
export type AssociationTabId = (typeof ASSOCIATION_TABS)[number];

const LABEL_KEYS = {
  about: "associationPage.tabs.about",
  creatures: "associationPage.tabs.creatures",
  "next-steps": "associationPage.tabs.nextSteps",
} as const;

function tabFromHash(hash: string): AssociationTabId | null {
  const id = hash.replace(/^#/, "");
  return (ASSOCIATION_TABS as readonly string[]).includes(id) ? (id as AssociationTabId) : null;
}

export default function AssociationTabs({
  panels,
}: {
  panels: Record<AssociationTabId, ReactNode>;
}) {
  const t = useT();
  const baseId = useId();
  const [active, setActive] = useState<AssociationTabId>("about");
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    function open(tab: AssociationTabId) {
      setActive(tab);
      // The panel shows on the next frame; then bring the tabs into view.
      requestAnimationFrame(() => {
        const button = tabRefs.current[tab];
        button?.scrollIntoView({ block: "start", behavior: "auto" });
        button?.focus({ preventScroll: true });
      });
    }
    function follow() {
      const tab = tabFromHash(window.location.hash);
      if (tab) open(tab);
    }
    // In-page links (#creatures) also work when the hash is already set.
    function onClick(e: MouseEvent) {
      const link = (e.target as Element | null)?.closest?.('a[href^="#"]');
      const tab = link ? tabFromHash(link.getAttribute("href") ?? "") : null;
      if (!tab) return;
      e.preventDefault();
      window.history.replaceState(null, "", `#${tab}`);
      open(tab);
    }
    // The hash is only known in the browser, after hydration.
    follow();
    window.addEventListener("hashchange", follow);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", follow);
      document.removeEventListener("click", onClick);
    };
  }, []);

  function select(tab: AssociationTabId) {
    setActive(tab);
    tabRefs.current[tab]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = ASSOCIATION_TABS.length - 1;
    const next =
      e.key === "ArrowRight"
        ? (index + 1) % ASSOCIATION_TABS.length
        : e.key === "ArrowLeft"
          ? (index - 1 + ASSOCIATION_TABS.length) % ASSOCIATION_TABS.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    select(ASSOCIATION_TABS[next]);
  }

  return (
    <div className={styles.tabs}>
      <div role="tablist" aria-label={t("associationPage.tabs.label")} className={styles.tablist}>
        {ASSOCIATION_TABS.map((tab, i) => (
          <button
            key={tab}
            ref={(el) => {
              tabRefs.current[tab] = el;
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${tab}`}
            aria-controls={tab}
            aria-selected={active === tab}
            tabIndex={active === tab ? 0 : -1}
            className={styles.tab}
            onClick={() => select(tab)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {t(LABEL_KEYS[tab])}
          </button>
        ))}
      </div>
      {ASSOCIATION_TABS.map((tab) => (
        <div
          key={tab}
          id={tab}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${tab}`}
          tabIndex={0}
          hidden={active !== tab}
          className={styles.tabpanel}
        >
          {panels[tab]}
        </div>
      ))}
    </div>
  );
}
