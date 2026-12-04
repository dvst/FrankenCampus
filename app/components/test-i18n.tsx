// Test helper (not a route file): renders Client Components that call useT()
// with a real dictionary, and gives directive-less components their t().
import type { ReactNode } from "react";
import type { Locale } from "../../lib/i18n/config";
import { createT, messagesFor } from "../../lib/i18n/translate";
import I18nProvider from "./I18nProvider";

export const tEn = createT("en");
export const tEs = createT("es");

/** `node` inside the provider for `locale` (English by default). */
export function withI18n(node: ReactNode, locale: Locale = "en") {
  return <I18nProvider value={{ locale, messages: messagesFor(locale) }}>{node}</I18nProvider>;
}
