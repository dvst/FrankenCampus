import type { CreatureStatus } from "@/lib/types";

// Progress text shown only while a creature is "proposed" (Req 5.5).
export function progressText(
  status: CreatureStatus,
  votes: number,
  threshold: number,
): string | null {
  if (status !== "proposed") return null;
  return `${Math.min(votes, threshold)} of ${threshold} votes to wake it up`;
}
