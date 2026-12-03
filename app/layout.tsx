import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import Link from "next/link";
import CreditsWidget from "./components/CreditsWidget";
import Footer from "./components/Footer";
import NotificationBell from "./components/NotificationBell";
import SessionBootstrap from "./components/SessionBootstrap";
import "./globals.css";
import styles from "./layout.module.css";

export const metadata: Metadata = {
  title: "FrankenCampus",
  description:
    "Creatures: mini-projects stitching a course topic with student associations.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <SessionBootstrap />
        <div className={styles.shell}>
          <header className={styles.header}>
            <Link href="/" className={styles.brand}>
              FrankenCampus
            </Link>
            <NotificationBell />
          </header>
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
