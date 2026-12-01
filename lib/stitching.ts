import type { CreatureStatus } from "@/lib/types";

export type AssociationDecision = "accepted" | "declined";

export type AssociationResponse = {
  associationId: string;
  decision: AssociationDecision;
};

// Mirrors recompute_creature_status in the database (Req 4.1 to 4.4).
// Only voted and stitching creatures change; proposed and alive are returned as is.
// Responses from associations not in associationIds are ignored.
export function nextStatus(
  currentStatus: CreatureStatus,
  responses: AssociationResponse[],
  associationIds: string[],
): CreatureStatus {
  if (currentStatus !== "voted" && currentStatus !== "stitching") {
    return currentStatus;
  }

  const ids = new Set(associationIds);
  const relevant = responses.filter((r) => ids.has(r.associationId));

  if (relevant.some((r) => r.decision === "declined")) return "voted";

  const accepted = new Set(
    relevant.filter((r) => r.decision === "accepted").map((r) => r.associationId),
  );
  if (ids.size > 0 && accepted.size === ids.size) return "alive";
  if (accepted.size >= 1) return "stitching";
  return "voted";
}
