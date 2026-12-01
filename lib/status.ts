import type { CreatureStatus } from "@/lib/types";

// Mirrors the database status trigger (Req 5.2 to 5.4).
// proposed -> voted at voteCount >= threshold; voted -> proposed below it.
// stitching and alive are never changed by votes.
export function statusForVotes(
  voteCount: number,
  threshold: number,
  currentStatus: CreatureStatus,
): CreatureStatus {
  if (currentStatus === "proposed" && voteCount >= threshold) return "voted";
  if (currentStatus === "voted" && voteCount < threshold) return "proposed";
  return currentStatus;
}
