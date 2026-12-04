"use client";

import { Suspense } from "react";
import Link from "next/link";
import StateMessage from "./components/StateMessage";
import { useT } from "./components/I18nProvider";
import { ICONS } from "@/lib/copy";

// Route error boundary. Next.js 16 passes `retry` (re-fetch and re-render).
// It renders inside the root layout, so the top bar stays (requirement 3.4).
export default function RouteError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Suspense fallback={null}>
      <ErrorMessage retry={retry} />
    </Suspense>
  );
}

function ErrorMessage({ retry }: { retry: () => void }) {
  const t = useT();
  return (
    <StateMessage icon={ICONS.error} title={t("error.title")} tone="danger" alert>
      <p>{t("error.body")}</p>
      <button type="button" onClick={() => retry()} className="comic-button">
        {t("error.retry")}
      </button>
      <p>
        <Link href="/">{t("error.home")}</Link>
      </p>
    </StateMessage>
  );
}
