import Link from "next/link";
import { waitingForAnswer, type ActivityRow, type ActivitySource } from "@/lib/association-stats";
import { displayAssociations } from "@/lib/creatures";
import { answersFromStatus, decisionAccess, type PairAnswer } from "@/lib/decision";
import { getViewer } from "@/lib/get-role";
import type { Translate } from "@/lib/i18n/format";
import type { Association, Creature } from "@/lib/types";
import CreatureDecision from "./CreatureDecision";
import WaitingList, { type WaitingItem } from "./WaitingList";
import styles from "./WaitingList.module.css";

// "Waiting for your answer" (Phase 8, requirement 12.1): only when the
// visitor acts as an author of this association. Reuses CreatureDecision, so
// every Accept / Decline goes through decideAction, which re-checks the
// persona, pair and stage on the server. Reads cookies (getViewer): render
// inside <Suspense>.
export default async function AssociationWaiting({
  association,
  rows,
  source,
  creatures,
  associations,
  headingClassName,
  className,
  t,
}: {
  association: Association;
  rows: readonly ActivityRow[];
  source: ActivitySource;
  /** The association's creatures in the visitor's language, by id. */
  creatures: ReadonlyMap<string, Creature>;
  associations: readonly Association[];
  headingClassName?: string;
  className?: string;
  t: Translate;
}) {
  const viewer = await getViewer();
  if (viewer.role !== "author" || !viewer.associationIds.includes(association.id)) return null;

  const items: WaitingItem[] = waitingForAnswer(rows, association.id).flatMap((row) => {
    const creature = creatures.get(row.creatureId);
    if (!creature) return [];
    const pairIds = displayAssociations(creature);
    const pair = pairIds
      .map((id) => associations.find((a) => a.id === id))
      .filter((a): a is Association => a !== undefined);
    const answers: PairAnswer[] =
      source === "timeline"
        ? pairIds.map((id) => ({ associationId: id, state: row.answers[id] ?? "pending" }))
        : answersFromStatus(row.status, pairIds);
    const access = decisionAccess(viewer, { status: row.status, pairIds });
    return [
      {
        id: creature.id,
        node: (
          <div>
            <CreatureDecision
              creatureId={creature.id}
              status={row.status}
              associations={pair}
              answers={answers}
              eligibleAssociationIds={access.eligibleIds}
              headingLevel={3}
              heading={creature.title}
            />
            <p className={styles.open}>
              <Link href={`/creatures/${creature.id}`}>{t("associationPage.waiting.open", { title: creature.title })}</Link>
            </p>
          </div>
        ),
      },
    ];
  });

  return (
    <section className={className} aria-labelledby="waiting-h">
      <h2 id="waiting-h" className={headingClassName}>
        {t("associationPage.waiting.heading")}
      </h2>
      <WaitingList items={items} empty={<p>{t("associationPage.waiting.empty")}</p>} />
    </section>
  );
}
