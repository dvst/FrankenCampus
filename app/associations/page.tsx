import type { Metadata } from "next";
import { Suspense } from "react";
import AssociationBrowser from "@/app/components/AssociationBrowser";
import AssociationGrid from "@/app/components/AssociationGrid";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import Localized from "@/app/components/Localized";
import { buildSearchIndex } from "@/lib/association-search";
import { getT } from "@/lib/i18n/server";
import { ASSOCIATIONS_CRUMB, HOME_CRUMB, currentCrumb } from "@/lib/nav";
import type { Locale } from "@/lib/i18n/config";
import type { Translate } from "@/lib/i18n/format";
import { getAssociations } from "@/lib/static-data";

// Title in the active language (Phase 8, requirement 5.5).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("meta.pageTitle", { page: t("meta.associations") }) };
}

// The search text covers both languages whatever the visitor reads
// (Phase 8, requirement 11.2). Built once per server instance from the
// static JSON.
const SEARCH_INDEX = buildSearchIndex(
  getAssociations({ locale: "en" }),
  getAssociations({ locale: "es" }),
);

// Requirement 5.2. Only uses data/associations.json (Spanish profile texts
// from data/i18n, Phase 8 req 5.1); the English version is the static shell
// and the visitor's language streams in. The search box and interest chips
// (Phase 8, requirement 11) read the URL, so until they render the full list
// is shown without them.
export default function AssociationsPage() {
  return (
    <Localized namespaces={["associationsPage"]}>
      {(t, locale) => <AssociationList t={t} locale={locale} />}
    </Localized>
  );
}

function AssociationList({ t, locale }: { t: Translate; locale: Locale }) {
  const associations = getAssociations({ locale });
  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, currentCrumb(ASSOCIATIONS_CRUMB)]} t={t} />
      <h1>{t("associationsPage.heading")}</h1>
      <p>{t("associationsPage.intro")}</p>
      <Suspense fallback={<AssociationGrid associations={associations} />}>
        <AssociationBrowser associations={associations} index={SEARCH_INDEX} />
      </Suspense>
    </>
  );
}
