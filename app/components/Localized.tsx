import { Suspense, type ReactNode } from "react";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";
import type { Translate } from "@/lib/i18n/format";
import { getLocale } from "@/lib/i18n/server";
import { DICTIONARIES, createT, pickNamespaces, type Namespace } from "@/lib/i18n/translate";
import I18nProvider from "./I18nProvider";

// Server helpers for translated content in otherwise static parts of a page
// (Phase 8, requirement 5). The language comes from the request (cookie,
// then Accept-Language), so under Cache Components it can only be read inside
// <Suspense>. These helpers render the English version as the fallback, which
// keeps a complete static shell (English visitors never see it change), and
// stream the version in the visitor's language in the same response.

/** English t() for static fallbacks (skeleton labels, the static shell). */
export const STATIC_T: Translate = createT(DEFAULT_LOCALE);

/**
 * Gives Client Components that call useT() an English dictionary right away,
 * so they can render in a static fallback without waiting for the request.
 * Only the listed groups are sent to the browser.
 */
export function EnglishI18n({
  namespaces,
  children,
}: {
  namespaces: readonly Namespace[];
  children: ReactNode;
}) {
  return (
    <I18nProvider
      value={{
        locale: DEFAULT_LOCALE,
        messages: pickNamespaces(DICTIONARIES[DEFAULT_LOCALE], namespaces),
      }}
    >
      {children}
    </I18nProvider>
  );
}

/**
 * Client Components that call useT(), outside any other Suspense boundary
 * (the root layout, static pages). The fallback is the same tree in English;
 * `namespaces` lists the dictionary groups it reads.
 */
export function ClientLocalized({
  namespaces,
  children,
}: {
  namespaces: readonly Namespace[];
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<EnglishI18n namespaces={namespaces}>{children}</EnglishI18n>}>
      {children}
    </Suspense>
  );
}

/**
 * Server-rendered text in the active language: `children` is called with t()
 * and the locale. The fallback is the English render. Pass `namespaces` when
 * the render includes Client Components that call useT().
 */
export default function Localized({
  children,
  namespaces,
}: {
  children: (t: Translate, locale: Locale) => ReactNode;
  namespaces?: readonly Namespace[];
}) {
  const english = children(STATIC_T, DEFAULT_LOCALE);
  return (
    <Suspense
      fallback={
        namespaces ? <EnglishI18n namespaces={namespaces}>{english}</EnglishI18n> : english
      }
    >
      <LocalizedContent render={children} />
    </Suspense>
  );
}

async function LocalizedContent({
  render,
}: {
  render: (t: Translate, locale: Locale) => ReactNode;
}) {
  const locale = await getLocale();
  return render(createT(locale), locale);
}
