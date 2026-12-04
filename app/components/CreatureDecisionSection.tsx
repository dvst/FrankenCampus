import { getCreatureAnswers } from "@/lib/decision-queries";
import { decisionAccess } from "@/lib/decision";
import { getViewer } from "@/lib/get-role";
import type { Association, CreatureStatus } from "@/lib/types";
import CreatureDecision from "./CreatureDecision";

// Server half of the Accept / Decline box on the creature page (Phase 8,
// requirement 8). Reads the viewer's author rows and both answers on the
// server; the viewer lookup reads cookies, so render this inside <Suspense>.
// Hidden for Proposed creatures (no answers yet). The buttons are only a UI
// hint: decideAction re-checks the persona for every write.
export default async function CreatureDecisionSection({
  creatureId,
  status,
  associations,
}: {
  creatureId: string;
  status: CreatureStatus;
  /** The creature's pair, in display order. */
  associations: readonly Association[];
}) {
  const pairIds = associations.map((a) => a.id);
  if (status === "proposed") return null;
  // Independent reads: the viewer (cookies) and the cached answers.
  const [viewer, answers] = await Promise.all([
    getViewer(),
    getCreatureAnswers(creatureId, status, pairIds),
  ]);
  const access = decisionAccess(viewer, { status, pairIds });
  if (!access.show) return null;
  return (
    <CreatureDecision
      creatureId={creatureId}
      status={status}
      associations={associations}
      answers={answers}
      eligibleAssociationIds={access.eligibleIds}
    />
  );
}
