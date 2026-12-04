// Theme resolution shared by the pre-paint script and the picker (phase 7,
// requirements 6.3 to 6.5). The pure functions are unit tested; the inline
// script is generated from the same constants so the two cannot drift.
import { DEFAULT_THEME, LIGHT_DEFAULT_THEME, THEMES, isThemeId, type ThemeId } from "./themes";

export const THEME_STORAGE_KEY = "frankencampus-theme";

/** Saved choice if valid, else Lab Night for dark and Ghost Mist for light. */
export function resolveTheme(stored: unknown, prefersDark: boolean): ThemeId {
  if (isThemeId(stored)) return stored;
  return prefersDark ? DEFAULT_THEME : LIGHT_DEFAULT_THEME;
}

/** Reads the saved theme; null when storage is missing, blocked or throws. */
export function readStoredTheme(storage?: Pick<Storage, "getItem">): string | null {
  try {
    const s = storage ?? (typeof localStorage === "undefined" ? undefined : localStorage);
    return s ? s.getItem(THEME_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

/** Saves the choice; returns false when storage is blocked (the theme still applies for the visit). */
export function storeTheme(id: ThemeId, storage?: Pick<Storage, "setItem">): boolean {
  try {
    const s = storage ?? (typeof localStorage === "undefined" ? undefined : localStorage);
    if (!s) return false;
    s.setItem(THEME_STORAGE_KEY, id);
    return true;
  } catch {
    return false;
  }
}

/** Source of the synchronous script placed in <head>. Mirrors resolveTheme. */
export function themeInitScript(): string {
  const ids = JSON.stringify(THEMES.map((t) => t.id));
  return (
    `(function(){var d=document.documentElement,t=null;` +
    `try{t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}` +
    `if(${ids}.indexOf(t)<0){var dark=true;` +
    `try{dark=window.matchMedia("(prefers-color-scheme: dark)").matches}catch(e){}` +
    `t=dark?${JSON.stringify(DEFAULT_THEME)}:${JSON.stringify(LIGHT_DEFAULT_THEME)}}` +
    `d.dataset.theme=t})()`
  );
}
