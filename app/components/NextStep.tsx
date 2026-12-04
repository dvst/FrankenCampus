import { getViewer } from "@/lib/get-role";
import type { Translate } from "@/lib/i18n/format";
import { getT } from "@/lib/i18n/server";
import { stitchAccess } from "@/lib/role";
import { nextStepText } from "@/lib/stepper";
import type { CreatureStatus } from "@/lib/types";
import styles from "./NextStep.module.css";

// "What can I do now?" line on the creature detail page only (requirement
// 5.4). Cards never render this.

export function NextStepView({ text, t }: { text: string; t: Translate }) {
  return (
    <section className={styles.box}>
      <h2 className={styles.heading}>{t("nextStep.heading")}</h2>
      <p className={styles.text}>{text}</p>
    </section>
  );
}

/** Student wording, usable as the Suspense fallback while the role loads. */
export function NextStepFallback({ status, t }: { status: CreatureStatus; t: Translate }) {
  return <NextStepView text={nextStepText(status, false, t)} t={t} />;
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
  const [viewer, t] = await Promise.all([getViewer(), getT()]);
  const access = stitchAccess(viewer, { status, associationIds });
  return <NextStepView text={nextStepText(status, access.kind === "allowed", t)} t={t} />;
}
