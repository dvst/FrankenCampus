"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { menuTransition, type MenuEvent } from "../../lib/site-menu";
import { startTour } from "../../lib/tour";
import { useT } from "./I18nProvider";
import LanguageSwitcher from "./LanguageSwitcher";
import ThemePicker from "./ThemePicker";
import styles from "./SiteMenu.module.css";

// The one menu button of the top bar (Phase 8, requirement 3.4 and 3.6).
//
// Pattern: a disclosure, not an ARIA menu. The button has aria-expanded and
// aria-controls and shows a non-modal panel with ordinary controls in Tab
// order: on mobile the main links first, then the theme radio group, the
// EN / ES toggle, "Take the tour" and "Reset my demo identity". role="menu"
// would only allow menuitems and would claim the arrow keys the theme radio
// group needs, so screen readers would announce controls that do not behave
// as promised.
//
// Keyboard and pointer: opening focuses the first visible item; Escape
// closes and returns focus to the button; a click outside, Tab past the last
// item or following a link closes it without moving focus; choosing a theme
// closes it and returns focus to the button (requirement 2). The rules are in
// lib/site-menu.ts.
//
// `nav` (links, mobile only) and `account` (reset or sign in) are rendered by
// the server, because they depend on the session.
export default function SiteMenu({
  nav,
  account,
  initialOpen = false,
}: {
  nav?: ReactNode;
  account?: ReactNode;
  /** Only for tests: render with the panel open. */
  initialOpen?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(initialOpen);
  // Set when the panel should move focus to its first item once it renders.
  const focusFirstOnOpen = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const panelId = `${baseId}-panel`;
  const themeTitleId = `${baseId}-theme`;

  function send(event: MenuEvent) {
    const change = menuTransition(open, event);
    focusFirstOnOpen.current = change.focus === "first";
    setOpen(change.open);
    if (change.focus === "button") buttonRef.current?.focus();
  }

  // Latest send() for the document listener, which is attached once per opening.
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  });

  useEffect(() => {
    if (!open) return;
    if (focusFirstOnOpen.current) {
      focusFirstOnOpen.current = false;
      firstFocusable(panelRef.current)?.focus();
    }
    function onPointerDown(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) sendRef.current("outside");
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      send("escape");
    }
  }

  function onBlur(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget as Node | null;
    // relatedTarget is null when focus goes nowhere (a click on plain text);
    // the pointerdown listener covers clicks outside.
    if (open && next && !wrapRef.current?.contains(next)) send("focusLeft");
  }

  function onPanelClick(event: MouseEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("a[href]")) send("linkFollowed");
  }

  function takeTour() {
    send("tourStarted");
    startTour();
  }

  return (
    <div ref={wrapRef} className={styles.wrap} onKeyDown={onKeyDown} onBlur={onBlur}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-expanded={open}
        aria-controls={panelId}
        data-tour="menu"
        onClick={() => send("toggle")}
      >
        <span className={styles.icon} aria-hidden="true">
          {open ? "✕" : "☰"}
        </span>
        <span className={styles.buttonLabel}>{t("menu.button")}</span>
      </button>
      <div
        ref={panelRef}
        id={panelId}
        className={styles.panel}
        hidden={!open}
        onClick={onPanelClick}
      >
        {open && (
          <>
            {nav && (
              <div className={styles.mobileNav} data-menu-section="pages">
                {nav}
              </div>
            )}
            <div
              role="group"
              aria-labelledby={themeTitleId}
              className={styles.section}
              data-menu-section="theme"
            >
              <p id={themeTitleId} className={styles.title}>
                {t("menu.theme")}
              </p>
              <ThemePicker labelledBy={themeTitleId} onChosen={() => send("themeChosen")} />
            </div>
            <div className={`${styles.section} ${styles.row}`} data-menu-section="language">
              <p className={styles.title} aria-hidden="true">
                {t("menu.language")}
              </p>
              <LanguageSwitcher />
            </div>
            <div className={styles.section} data-menu-section="tour">
              <button type="button" className={styles.item} onClick={takeTour}>
                <span aria-hidden="true">🧭</span> {t("menu.tour")}
              </button>
            </div>
            {account && (
              <div className={styles.section} data-menu-section="reset">
                {account}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** First visible, focusable element in the panel (radios out of the roving order are skipped). */
function firstFocusable(root: HTMLElement | null): HTMLElement | null {
  if (!root) return null;
  const candidates = root.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  for (const el of candidates) {
    if (el.tabIndex >= 0 && el.getClientRects().length > 0) return el;
  }
  return null;
}
