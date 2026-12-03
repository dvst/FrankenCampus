import Link from "next/link";
import { STITCH_ACTION_COPY } from "@/lib/copy";
import { getViewer } from "@/lib/get-role";
import { stitchAccess } from "@/lib/role";
import type { CreatureStatus } from "@/lib/types";
import DisabledAction from "./DisabledAction";
import styles from "./StitchAction.module.css";

// "Approve and stitch" on the creature detail page (requirement 4.3). Shown
// only while the creature takes responses (voted or stitching). Authors of one
// of its associations get a link to their panel, where the accept/decline
// buttons live; everyone else gets the action disabled with the reason.
//
// The role is read on the server, so render this inside <Suspense>. The write
// itself is re-checked in stitchAction and by the database.
export default async function StitchAction({
  creatureId,
  status,
  associationIds,
}: {
  creatureId: string;
  status: CreatureStatus;
  associationIds: readonly string[];
}) {
  const access = stitchAccess(await getViewer(), { status, associationIds });
  if (access.kind === "none") return null;
  if (access.kind === "allowed") {
    return (
      <Link
        href={`/author#creature-${encodeURIComponent(creatureId)}`}
        className={styles.link}
      >
        <span aria-hidden="true">🧵</span> {STITCH_ACTION_COPY.label}
      </Link>
    );
  }
  return (
    <DisabledAction
      label={STITCH_ACTION_COPY.label}
      reason={
        access.reason === "student"
          ? STITCH_ACTION_COPY.whyStudent
          : STITCH_ACTION_COPY.whyOtherAssociation
      }
    />
  );
}
