import type { Metadata } from "next";
import Link from "next/link";
import Localized from "./components/Localized";
import StateMessage from "./components/StateMessage";
import { ICONS } from "@/lib/copy";
import { getT } from "@/lib/i18n/server";

// Root 404 for unmatched URLs and notFound() calls without a closer
// not-found file. It renders inside the root layout, so the top bar stays
// (requirement 3.4). Server Component only: Next.js ships it with every route.
// The English text is the static shell; the visitor's language streams in.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("meta.pageTitle", { page: t("meta.notFound") }) };
}

export default function NotFound() {
  return (
    <Localized>
      {(t) => (
        <>
          <h1>{t("notFound.title")}</h1>
          <StateMessage icon={ICONS.notFound} title="404">
            <p>{t("notFound.body")}</p>
            <p>
              <Link href="/">{t("notFound.home")}</Link>
            </p>
          </StateMessage>
        </>
      )}
    </Localized>
  );
}
