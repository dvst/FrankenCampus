import Breadcrumbs from "@/app/components/Breadcrumbs";
import { AuthorPanelSkeleton } from "@/app/components/Skeleton";
import { AUTHOR_CRUMB, HOME_CRUMB } from "@/lib/nav";

export default function Loading() {
  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, { label: AUTHOR_CRUMB.label }]} />
      <h1>Association panel</h1>
      <AuthorPanelSkeleton />
    </>
  );
}
