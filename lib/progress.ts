import type { Translate } from "@/lib/i18n/format";
import type { CreatureStatus } from "@/lib/types";

// Progress text shown only while a creature is "proposed" (Req 5.5).
export function progressText(
  status: CreatureStatus,
  votes: number,
  threshold: number,
  t: Translate,
): string | null {
  if (status !== "proposed") return null;
  return t("creature.progress", { votes: Math.min(votes, threshold), threshold });
}
