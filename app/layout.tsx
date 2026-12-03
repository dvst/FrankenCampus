import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import CreditsWidget from "./components/CreditsWidget";
import Footer from "./components/Footer";
import SessionBootstrap from "./components/SessionBootstrap";
import TopBar from "./components/TopBar";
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
          <TopBar />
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
