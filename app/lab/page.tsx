import type { Metadata } from "next";
import { Suspense } from "react";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import Localized, { STATIC_T } from "@/app/components/Localized";
import LabForm, { type StudentDegree } from "@/app/components/LabForm";
import { SkeletonBlock, SkeletonRegion } from "@/app/components/Skeleton";
import { getPersona } from "@/lib/get-role";
import type { Locale } from "@/lib/i18n/config";
import { getLocale, getT } from "@/lib/i18n/server";
import { HOME_CRUMB, LAB_CRUMB, currentCrumb } from "@/lib/nav";
import { getAssociations, getDegree, getDegreeMeta, getDegrees } from "@/lib/static-data";

// Server Actions take the timeout of the page that uses them. Suggest makes
// up to 3 model attempts (main, retry, fallback), capped at 55 s by
// lib/bedrock.ts, like the /api/lab route (also 60 s).
export const maxDuration = 60;

// Title in the active language (Phase 8, requirement 5.5).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("meta.pageTitle", { page: t("meta.lab") }) };
}

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function LabPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <Localized>
        {(t) => (
          <>
            <Breadcrumbs items={[HOME_CRUMB, currentCrumb(LAB_CRUMB)]} t={t} />
            <h1>{t("labPage.heading")}</h1>
            <p>{t("lab.suggest.intro")}</p>
          </>
        )}
      </Localized>
      {/* The persona is read from the session cookie, so the form streams in
          after the static shell. */}
      <Suspense fallback={<LabFormSkeleton />}>
        <LabContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

// Associations and degrees come from /data. The persona decides the degree
// (Phase 8, req 9.1): a student persona gets a chip instead of the degree
// selector, and the server takes the degree from the persona again on every
// request. LabForm loads the remaining attempts itself on the client.
async function LabContent({ searchParams }: { searchParams: SearchParams }) {
  const [persona, locale, query] = await Promise.all([getPersona(), getLocale(), searchParams]);
  // Profiles and degree names in the visitor's language (Phase 8, req 5.1).
  const associations = getAssociations({ matchableOnly: true, locale });
  const degrees = getDegrees(locale);
  // ?with=<id> from "Open the lab with this association" (req 12.1); only a
  // known association id is passed on.
  const withId = typeof query.with === "string" ? query.with : null;
  const initialAssociationId = associations.some((a) => a.id === withId) ? withId : null;
  return (
    <LabForm
      initialAssociationId={initialAssociationId}
      associations={associations}
      degrees={degrees.map((d) => {
        const meta = getDegreeMeta(d.id);
        return meta
          ? { id: d.id, name: d.name, icon: meta.icon, code: meta.code, color: meta.color }
          : { id: d.id, name: d.name };
      })}
      studentDegree={studentDegreeOf(
        persona.kind === "student" ? persona.degreeId : undefined,
        locale,
      )}
    />
  );
}

function studentDegreeOf(degreeId: string | undefined, locale: Locale): StudentDegree | null {
  if (!degreeId) return null;
  const degree = getDegree(degreeId, locale);
  const meta = getDegreeMeta(degreeId);
  if (!degree || !meta) return null;
  return { id: degree.id, name: degree.name, icon: meta.icon, code: meta.code, color: meta.color };
}

function LabFormSkeleton() {
  return (
    <SkeletonRegion label={STATIC_T("loading.lab")}>
      <SkeletonBlock width="11em" height="1em" />
      <SkeletonBlock width="100%" height="7rem" radius="6px" />
      <SkeletonBlock width="6rem" height="2rem" round />
    </SkeletonRegion>
  );
}
