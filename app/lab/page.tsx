import { Suspense } from "react";
import { io } from "next/cache";
import CardSkeleton from "@/app/components/CardSkeleton";
import LabForm from "@/app/components/LabForm";
import { getAssociations, getDegrees } from "@/lib/queries";

export default function LabPage() {
  return (
    <>
      <h1>Student lab</h1>
      <p>
        Combine 2 or 3 associations, pick your degree and describe what you want
        to practise. The lab will stitch one creature for others to vote on.
      </p>
      <Suspense fallback={<CardSkeleton count={1} label="Loading lab…" />}>
        <LabContent />
      </Suspense>
    </>
  );
}

async function LabContent() {
  await io();
  const [associations, degrees] = await Promise.all([
    getAssociations({ matchableOnly: true }),
    getDegrees(),
  ]);
  return (
    <LabForm
      associations={associations.map((a) => ({
        id: a.id,
        displayName: a.displayName,
      }))}
      degrees={degrees.map((d) => ({ id: d.id, name: d.name }))}
    />
  );
}
