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
// Every user-facing string lives in the two JSON files (task 6.2); lib/copy.ts
// keeps only icons, tones and helpers that take t(). Where the words come from:
// - Server Components: `await getT()` (inside <Suspense>), or the Localized
//   helpers in app/components/Localized.tsx for otherwise static parts;
// - Client Components: `useT()` (inside <Suspense>);
// - directive-less shared components (StatusStepper, LabBanner, ...): a `t`
//   prop from their parent;
// - Server Actions and route handlers: they return `messageKey` (and
//   `messageVars`) and the browser translates them, so the message follows
//   the language the visitor sees.
// app/no-hardcoded-text.test.ts fails on English left in JSX.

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

/** Top-level groups of a dictionary ("nav", "lab", ...). */
export type Namespace = keyof typeof en;

/**
 * Only the given top-level groups of a dictionary. Static-shell fallbacks send
 * the client just the English groups their components read, not the whole file.
 */
export function pickNamespaces(messages: MessageTree, namespaces: readonly Namespace[]): MessageTree {
  const out: MessageTree = {};
  for (const ns of namespaces) if (Object.hasOwn(messages, ns)) out[ns] = messages[ns];
  return out;
}

/** t() for a locale: its dictionary, then English, then the key itself. */
export function createT(locale: Locale, dictionaries = DICTIONARIES): Translate {
  const primary = dictionaries[locale];
  const fallback = dictionaries[DEFAULT_LOCALE];
  return (key, vars) => interpolate(lookup(primary, key) ?? lookup(fallback, key) ?? key, vars);
}
