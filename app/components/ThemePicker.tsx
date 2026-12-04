"use client";

import { useEffect, useId, useRef, useState } from "react";
import { THEMES, isThemeId, type ThemeId } from "../../lib/themes";
import { resolveTheme, storeTheme } from "../../lib/theme-resolve";
import type { MessageKey } from "../../lib/i18n/format";
import { useT } from "./I18nProvider";
import styles from "./ThemePicker.module.css";

// Theme picker in the top bar (phase 7, requirement 6.3). A disclosure button
// opens a radio group of swatches. Arrow keys move between themes (roving
// tabindex), Escape closes. The selected swatch shows a check mark, so the
// state does not depend on colour alone. The choice is saved in localStorage
// inside try/catch; if storage is blocked the theme still applies for the visit.
export default function ThemePicker() {
  const t = useT();
  const [open, setOpen] = useState(false);
  // null until mounted: the pre-paint script owns the real value.
  const [current, setCurrent] = useState<ThemeId | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  const panelId = useId();

  useEffect(() => {
    const applied = document.documentElement.dataset.theme;
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncs with the DOM value set before hydration
    setCurrent(isThemeId(applied) ? applied : resolveTheme(null, prefersDark));
  }, []);

  // Applies the choice to <html>; runs for the initial synced value too (a no-op).
  useEffect(() => {
    if (current) document.documentElement.dataset.theme = current;
  }, [current]);

  function choose(id: ThemeId) {
    storeTheme(id);
    setCurrent(id);
  }

  function onRadioKey(e: React.KeyboardEvent, index: number) {
    const last = THEMES.length - 1;
    let next = index;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = index === 0 ? last : index - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else return;
    e.preventDefault();
    choose(THEMES[next].id);
    radios.current[next]?.focus();
  }

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  const selectedIndex = THEMES.findIndex((theme) => theme.id === current);
  const tabbable = selectedIndex >= 0 ? selectedIndex : 0;

  return (
    <div
      className={styles.wrap}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) close();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        {t("theme.button")}
      </button>
      {open && (
        <div id={panelId} className={styles.panel}>
          <div role="radiogroup" aria-label={t("theme.group")} className={styles.group}>
            {THEMES.map((theme, i) => {
              const checked = theme.id === current;
              return (
                <button
                  key={theme.id}
                  ref={(el) => {
                    radios.current[i] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={i === tabbable ? 0 : -1}
                  className={styles.option}
                  onClick={() => choose(theme.id)}
                  onKeyDown={(e) => onRadioKey(e, i)}
                >
                  <span
                    className={styles.swatch}
                    aria-hidden="true"
                    style={{
                      background: `linear-gradient(135deg, ${theme.swatch[0]} 0 50%, ${theme.swatch[1]} 50% 75%, ${theme.swatch[2]} 75% 100%)`,
                    }}
                  />
                  <span className={styles.label}>{t(`theme.names.${theme.id}` as MessageKey)}</span>
                  <span className={styles.check} aria-hidden="true">
                    {checked ? "✓" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
