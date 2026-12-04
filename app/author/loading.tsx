import Breadcrumbs from "@/app/components/Breadcrumbs";
import Localized, { STATIC_T } from "@/app/components/Localized";
import { AuthorPanelSkeleton } from "@/app/components/Skeleton";
import { AUTHOR_CRUMB, HOME_CRUMB, currentCrumb } from "@/lib/nav";

export default function Loading() {
  return (
    <>
      <Localized>
        {(t) => (
          <>
            <Breadcrumbs items={[HOME_CRUMB, currentCrumb(AUTHOR_CRUMB)]} t={t} />
            <h1>{t("author.heading")}</h1>
          </>
        )}
      </Localized>
      <AuthorPanelSkeleton t={STATIC_T} />
    </>
  );
}
