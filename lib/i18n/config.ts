// Supported languages and how the active one is chosen (Phase 8, requirement
// 5.2). Pure module: no React or Next.js imports, so the server helpers, the
// client switcher, the inline <head> script and the tests all share it.
//
// Order of precedence: the saved choice (cookie `fc_locale`, set by the
// language switcher), then the browser language (`Accept-Language`), then
// English. Routes never change with the language.

export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Cookie written by the language switcher. Not httpOnly: the pre-paint script reads it. */
export const LOCALE_COOKIE = "fc_locale";
/** One year, in seconds. */
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Each language named in itself, as language switchers usually show it. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", es: "Español" };
/** Short label on the switcher buttons. */
export const LOCALE_SHORT: Record<Locale, string> = { en: "EN", es: "ES" };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Language tags from an Accept-Language header, most preferred first.
 * `es-ES,es;q=0.9,en;q=0.8` gives ["es-es", "es", "en"]. Entries with q=0,
 * a malformed q or the "*" wildcard are dropped; equal weights keep the
 * header order.
 */
export function parseAcceptLanguage(header: string | null | undefined): string[] {
  if (!header) return [];
  const entries: { tag: string; q: number; index: number }[] = [];
  header.split(",").forEach((part, index) => {
    const [rawTag, ...params] = part.trim().split(";");
    const tag = rawTag.trim().toLowerCase();
    if (!tag || tag === "*" || !/^[a-z]{1,8}(-[a-z0-9]{1,8})*$/.test(tag)) return;
    let q = 1;
    for (const param of params) {
      const [name, value] = param.trim().split("=");
      if (name?.trim().toLowerCase() !== "q") continue;
      q = /^(0(\.\d{0,3})?|1(\.0{0,3})?)$/.test(value?.trim() ?? "") ? Number(value) : -1;
    }
    if (q <= 0) return;
    entries.push({ tag, q, index });
  });
  return entries.sort((a, b) => b.q - a.q || a.index - b.index).map((e) => e.tag);
}

/** First supported language in a preference list ("es-MX" counts as "es"). */
export function pickLocale(tags: readonly string[]): Locale | null {
  for (const tag of tags) {
    const primary = tag.toLowerCase().split("-")[0];
    if (isLocale(primary)) return primary;
  }
  return null;
}

/** Saved choice, then browser language, then English. Invalid cookies are ignored. */
export function resolveLocale(input: {
  cookie?: string | null;
  acceptLanguage?: string | null;
}): Locale {
  if (isLocale(input.cookie)) return input.cookie;
  return pickLocale(parseAcceptLanguage(input.acceptLanguage)) ?? DEFAULT_LOCALE;
}

/** Cookie string the switcher writes with `document.cookie`. */
export function localeCookie(locale: Locale, secure: boolean): string {
  return (
    `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax` +
    (secure ? "; Secure" : "")
  );
}

/**
 * Inline <head> script that sets <html lang> before the first paint. The
 * root layout stays prerendered with lang="en" (reading the cookie on the
 * server there would make every route wait for the request), so this script
 * applies the same precedence in the browser: the cookie, then
 * navigator.languages, then English. `HtmlLang` re-applies the server's
 * answer after hydration.
 */
export function localeInitScript(): string {
  const locales = JSON.stringify(LOCALES);
  return (
    `(function(){var L=${locales},l=null;` +
    `try{var m=document.cookie.match(/(?:^|; )${LOCALE_COOKIE}=([^;]*)/);if(m&&L.indexOf(m[1])>=0)l=m[1]}catch(e){}` +
    `if(!l){var n=navigator.languages||[navigator.language||""];` +
    `for(var i=0;i<n.length&&!l;i++){var p=String(n[i]).toLowerCase().split("-")[0];if(L.indexOf(p)>=0)l=p}}` +
    `document.documentElement.lang=l||${JSON.stringify(DEFAULT_LOCALE)}})()`
  );
}
