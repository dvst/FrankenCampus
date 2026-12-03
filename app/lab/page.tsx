import Breadcrumbs from "@/app/components/Breadcrumbs";
import LabForm from "@/app/components/LabForm";
import { HOME_CRUMB, LAB_CRUMB } from "@/lib/nav";
import { getAssociations, getDegrees } from "@/lib/static-data";

export default function LabPage() {
  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, { label: LAB_CRUMB.label }]} />
      <h1>Student lab</h1>
      <p>
        Combine 2 or 3 associations, pick your degree and describe what you want
        to practise. The lab will stitch one creature for others to vote on.
      </p>
      <LabContent />
    </>
  );
}

// Associations and degrees come from /data, so the form is part of the static
// page. LabForm loads the remaining attempts itself on the client.
function LabContent() {
  const associations = getAssociations({ matchableOnly: true });
  const degrees = getDegrees();
  return (
    <LabForm
      associations={associations.map((a) => ({
        id: a.id,
        name: a.name,
      }))}
      degrees={degrees.map((d) => ({ id: d.id, name: d.name }))}
    />
  );
}
