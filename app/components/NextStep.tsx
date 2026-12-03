import { NEXT_STEP_COPY } from "@/lib/copy";
import { getViewer } from "@/lib/get-role";
import { stitchAccess } from "@/lib/role";
import { nextStepText } from "@/lib/stepper";
import type { CreatureStatus } from "@/lib/types";
import styles from "./NextStep.module.css";

// "What can I do now?" line on the creature detail page only (requirement
// 5.4). Cards never render this.

export function NextStepView({ text }: { text: string }) {
  return (
    <section className={styles.box}>
      <h2 className={styles.heading}>{NEXT_STEP_COPY.heading}</h2>
      <p className={styles.text}>{text}</p>
    </section>
  );
}

/** Student wording, usable as the Suspense fallback while the role loads. */
export function NextStepFallback({ status }: { status: CreatureStatus }) {
  return <NextStepView text={nextStepText(status, false)} />;
}

/**
 * Wording for the current viewer. The role is read on the server, so render
 * this inside <Suspense>. It only changes the text; the stitch write is
 * re-checked in the Server Action and by the database.
 */
export default async function NextStep({
  status,
  associationIds,
}: {
  status: CreatureStatus;
  associationIds: readonly string[];
}) {
  const access = stitchAccess(await getViewer(), { status, associationIds });
  return (
    <NextStepView text={nextStepText(status, access.kind === "allowed")} />
  );
}
