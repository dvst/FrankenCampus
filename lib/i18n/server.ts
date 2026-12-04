import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, resolveLocale, type Locale } from "./config";
import type { ClientI18n, Translate } from "./format";
import { createT, messagesFor } from "./translate";

// Active language on the server (Phase 8, requirement 5.2): the fc_locale
// cookie, then Accept-Language, then English. Works in Server Components,
// generateMetadata, Server Actions and Route Handlers.
//
// It reads request data, so under Cache Components a Server Component that
// awaits it must sit inside <Suspense> (the static shell keeps its English
// fallback and the translated part streams in the same response). Do not
// await it in the root layout body or in a "use cache" scope; pass the
// promise down instead, as the layout does with getClientI18n().

export const getLocale = cache(async (): Promise<Locale> => {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  return resolveLocale({
    cookie: cookieStore.get(LOCALE_COOKIE)?.value,
    acceptLanguage: headerList.get("accept-language"),
  });
});

/** t() for the active language. */
export async function getT(): Promise<Translate> {
  return createT(await getLocale());
}

/** Locale and its merged dictionary for the client provider (useT). */
export async function getClientI18n(): Promise<ClientI18n> {
  const locale = await getLocale();
  return { locale, messages: messagesFor(locale) };
}
