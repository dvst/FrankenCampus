// Dictionaries and the server-side t() (Phase 8, requirement 5). Server
// Components use it through lib/i18n/server.ts, tests directly. Client
// Components use useT() (app/components/I18nProvider.tsx), which only needs
// lib/i18n/format.ts and the dictionary the server sends.
//
// Keys are dot paths into messages/en.json ("nav.creatures"). Values may hold
// {name} placeholders. A key missing in Spanish falls back to English, and a
// key missing everywhere returns the key itself, so a gap shows up as text
// instead of crashing a page. lib/i18n/messages.test.ts keeps both files in step.
//
// Migrating lib/copy.ts (task 6.2): move one group of strings at a time into
// both JSON files, then swap `COPY.x` for `t("group.x")` in its consumers.
// Untouched consumers keep reading lib/copy.ts in English meanwhile.

import en from "../../messages/en.json";
import es from "../../messages/es.json";
import { DEFAULT_LOCALE, type Locale } from "./config";
import { interpolate, lookup, type MessageTree, type Translate } from "./format";

export const DICTIONARIES: Record<Locale, MessageTree> = { en, es };

/** Deep copy of `base` with every string of `override` laid over it. */
export function mergeMessages(base: MessageTree, override: MessageTree): MessageTree {
  const out: MessageTree = {};
  for (const [key, value] of Object.entries(base)) {
    const over = Object.hasOwn(override, key) ? override[key] : undefined;
    if (typeof value === "string") out[key] = typeof over === "string" ? over : value;
    else out[key] = mergeMessages(value, typeof over === "object" && over !== null ? over : {});
  }
  return out;
}

/** Full dictionary for a locale, English filling any gap (sent to the client). */
export function messagesFor(locale: Locale): MessageTree {
  return locale === DEFAULT_LOCALE
    ? DICTIONARIES[DEFAULT_LOCALE]
    : mergeMessages(DICTIONARIES[DEFAULT_LOCALE], DICTIONARIES[locale]);
}

/** t() for a locale: its dictionary, then English, then the key itself. */
export function createT(locale: Locale, dictionaries = DICTIONARIES): Translate {
  const primary = dictionaries[locale];
  const fallback = dictionaries[DEFAULT_LOCALE];
  return (key, vars) => interpolate(lookup(primary, key) ?? lookup(fallback, key) ?? key, vars);
}
