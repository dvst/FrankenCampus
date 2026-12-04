"use client";

import { useEffect, useRef, useState } from "react";
import { THEMES, isThemeId, type ThemeId } from "../../lib/themes";
import { resolveTheme, storeTheme } from "../../lib/theme-resolve";
import type { MessageKey } from "../../lib/i18n/format";
import { useT } from "./I18nProvider";
import styles from "./ThemePicker.module.css";

// Theme swatches (Phase 7, requirement 6.3), shown in the site menu since
// Phase 8 (requirement 3.4). A radio group: arrow keys, Home and End move
// between themes and apply them as you go (roving tabindex), like any radio
// group. A click, or Enter or Space on a swatch, is the final choice: the
// theme applies and `onChosen` lets the menu close and give focus back to its
// button (Phase 8, requirement 2.1). The selected swatch shows a check mark,
// so the state does not depend on colour alone. The choice is saved in
// localStorage inside try/catch; if storage is blocked the theme still
// applies for the visit.
export default function ThemePicker({
  labelledBy,
  onChosen,
}: {
  /** id of the visible section title that names the group. */
  labelledBy?: string;
  /** Called after a click (or Enter or Space) applied a theme. */
  onChosen?: (id: ThemeId) => void;
}) {
  const t = useT();
  // null until mounted: the pre-paint script owns the real value.
  const [current, setCurrent] = useState<ThemeId | null>(null);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const applied = document.documentElement.dataset.theme;
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncs with the DOM value set before hydration
    setCurrent(isThemeId(applied) ? applied : resolveTheme(null, prefersDark));
  }, []);

  function apply(id: ThemeId) {
    storeTheme(id);
    // Applied at once, so the change is visible even if the menu unmounts this.
    document.documentElement.dataset.theme = id;
    setCurrent(id);
  }

  function select(id: ThemeId) {
    apply(id);
    onChosen?.(id);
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
    apply(THEMES[next].id);
    radios.current[next]?.focus();
  }

  const selectedIndex = THEMES.findIndex((theme) => theme.id === current);
  const tabbable = selectedIndex >= 0 ? selectedIndex : 0;

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : t("theme.group")}
      className={styles.group}
    >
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
            data-theme-option={theme.id}
            onClick={() => select(theme.id)}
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
  );
}
