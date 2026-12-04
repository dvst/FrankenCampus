import { Suspense } from "react";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import LabForm, { type StudentDegree } from "@/app/components/LabForm";
import { SkeletonBlock, SkeletonRegion } from "@/app/components/Skeleton";
import { LAB_SUGGEST_COPY, LOADING_COPY } from "@/lib/copy";
import { getPersona } from "@/lib/get-role";
import { HOME_CRUMB, LAB_CRUMB } from "@/lib/nav";
import { getAssociations, getDegree, getDegreeMeta, getDegrees } from "@/lib/static-data";

// Server Actions take the timeout of the page that uses them. Suggest makes
// up to 3 model attempts (main, retry, fallback), capped at 55 s by
// lib/bedrock.ts, like the /api/lab route (also 60 s).
export const maxDuration = 60;

export default function LabPage() {
  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, { label: LAB_CRUMB.label }]} />
      <h1>Student lab</h1>
      <p>{LAB_SUGGEST_COPY.intro}</p>
      {/* The persona is read from the session cookie, so the form streams in
          after the static shell. */}
      <Suspense fallback={<LabFormSkeleton />}>
        <LabContent />
      </Suspense>
    </>
  );
}

// Associations and degrees come from /data. The persona decides the degree
// (Phase 8, req 9.1): a student persona gets a chip instead of the degree
// selector, and the server takes the degree from the persona again on every
// request. LabForm loads the remaining attempts itself on the client.
async function LabContent() {
  const persona = await getPersona();
  const associations = getAssociations({ matchableOnly: true });
  const degrees = getDegrees();
  return (
    <LabForm
      associations={associations}
      degrees={degrees.map((d) => ({ id: d.id, name: d.name }))}
      studentDegree={studentDegreeOf(persona.kind === "student" ? persona.degreeId : undefined)}
    />
  );
}

function studentDegreeOf(degreeId: string | undefined): StudentDegree | null {
  if (!degreeId) return null;
  const degree = getDegree(degreeId);
  const meta = getDegreeMeta(degreeId);
  if (!degree || !meta) return null;
  return { id: degree.id, name: degree.name, icon: meta.icon, code: meta.code, color: meta.color };
}

function LabFormSkeleton() {
  return (
    <SkeletonRegion label={LOADING_COPY.lab}>
      <SkeletonBlock width="11em" height="1em" />
      <SkeletonBlock width="100%" height="7rem" radius="6px" />
      <SkeletonBlock width="6rem" height="2rem" round />
    </SkeletonRegion>
  );
}
