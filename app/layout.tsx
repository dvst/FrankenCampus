import type { Metadata } from "next";
import { Bangers, Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import CreditsWidget from "./components/CreditsWidget";
import FirstVisitBanner from "./components/FirstVisitBanner";
import Footer from "./components/Footer";
import SessionBootstrap from "./components/SessionBootstrap";
import TopBar from "./components/TopBar";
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
export const metadata: Metadata = {
  title: "FrankenCampus",
  description:
    "Creatures: mini-projects stitching a course topic with student associations.",
};
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        {/* Sets data-theme before first paint (Phase 7, req 6.5). */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
      </head>
      <body>
        <SessionBootstrap />
        <div className={styles.shell}>
          <TopBar />
          <FirstVisitBanner />
          <main className={styles.main}>{children}</main>
          <Footer />
        </div>
        <CreditsWidget />
        {/* Vercel Analytics and Speed Insights; they only send data on Vercel deployments. */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
