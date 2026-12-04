import type { Metadata } from "next";
import { Suspense } from "react";
import { Bangers, Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import CreditsWidget from "./components/CreditsWidget";
import FirstVisitBanner from "./components/FirstVisitBanner";
import Footer from "./components/Footer";
import I18nProvider, { HtmlLang } from "./components/I18nProvider";
import { ClientLocalized } from "./components/Localized";
import SessionBootstrap from "./components/SessionBootstrap";
import TopBar from "./components/TopBar";
import Tour from "./components/Tour";
import { DEFAULT_LOCALE, localeInitScript } from "../lib/i18n/config";
import { getClientI18n, getT } from "../lib/i18n/server";
import { themeInitScript } from "../lib/theme-resolve";
import "./globals.css";
import "../styles/themes.css";
import styles from "./layout.module.css";

// Self-hosted by next/font (no request to Google at runtime). The CSS
// variables feed --font-display and --font-body in globals.css (Req 7.2).
const display = Bangers({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-bangers",
});
const body = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

// Title and description in the active language (Phase 8, req 5.5). They read
// the request, so under Cache Components they stream with the rest of the
// request-time content; every route already has some.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("meta.title"), description: t("meta.description") };
}

// The layout itself never awaits the request: reading the language cookie
// here would make every route wait for it (no static shell). Instead:
// - <html lang> is prerendered as English and set before the first paint by
//   the inline script (cookie, then navigator.languages), then kept on the
//   server's answer by <HtmlLang>;
// - the client dictionary is passed as a promise that useT() unwraps inside
//   <Suspense>.
export default function RootLayout({ children }: LayoutProps<"/">) {
  const i18n = getClientI18n();
  return (
    <html
      lang={DEFAULT_LOCALE}
      className={`${display.variable} ${body.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Sets data-theme before first paint (Phase 7, req 6.5). */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
        {/* Sets lang before first paint (Phase 8, req 5.5). */}
        <script dangerouslySetInnerHTML={{ __html: localeInitScript() }} />
      </head>
      <body>
        <I18nProvider value={i18n}>
          <Suspense fallback={null}>
            <HtmlLang />
          </Suspense>
          <SessionBootstrap />
          <div className={styles.shell}>
            <TopBar />
            {/* Hidden until hydration (localStorage), so no static fallback. */}
            <Suspense fallback={null}>
              <FirstVisitBanner />
            </Suspense>
            <main className={styles.main}>{children}</main>
            <Footer />
          </div>
          {/* Tour bubble, started from the site menu or the toast (Phase 8, req 3.4). */}
          <Suspense fallback={null}>
            <Tour />
          </Suspense>
          <ClientLocalized namespaces={["credits"]}>
            <CreditsWidget />
          </ClientLocalized>
        </I18nProvider>
        {/* Vercel Analytics and Speed Insights; they only send data on Vercel deployments. */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
