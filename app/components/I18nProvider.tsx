"use client";

import { createContext, use, useLayoutEffect, useMemo, type ReactNode } from "react";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";
import { translatorFrom, type ClientI18n, type Translate } from "@/lib/i18n/format";

// Client side of the translations (Phase 8, requirement 5). The root layout
// passes a promise of { locale, messages } that resolves at request time (it
// reads the fc_locale cookie and Accept-Language), so the layout itself stays
// in the static shell. useT() and useLocale() unwrap it with use(): a Client
// Component that calls them suspends until the request data is there, so put
// it inside <Suspense> with an English fallback (see LanguageSwitcher in
// TopBar). Tests and stories can pass a plain object instead of a promise.

type I18nValue = ClientI18n | Promise<ClientI18n>;

const I18nContext = createContext<I18nValue | null>(null);

/** Without a provider: English locale, and t() returns the key itself. */
const NO_PROVIDER: ClientI18n = { locale: DEFAULT_LOCALE, messages: {} };

export default function I18nProvider({ value, children }: { value: I18nValue; children: ReactNode }) {
  return <I18nContext value={value}>{children}</I18nContext>;
}

function isPromise(value: I18nValue): value is Promise<ClientI18n> {
  return typeof (value as Promise<ClientI18n>).then === "function";
}

function useClientI18n(): ClientI18n {
  const value = use(I18nContext);
  if (!value) return NO_PROVIDER;
  return isPromise(value) ? use(value) : value;
}

/** Active language. Suspends until the request is known (wrap in <Suspense>). */
export function useLocale(): Locale {
  return useClientI18n().locale;
}

/** t() for the active language. Suspends until the request is known (wrap in <Suspense>). */
export function useT(): Translate {
  const { messages } = useClientI18n();
  return useMemo(() => translatorFrom(messages), [messages]);
}

/**
 * Keeps <html lang> on the server's answer after hydration and after a
 * language switch (requirement 5.5). The inline <head> script already set it
 * before the first paint; this corrects the rare case where the browser's
 * navigator.languages and the Accept-Language header disagree.
 */
export function HtmlLang() {
  const locale = useLocale();
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
