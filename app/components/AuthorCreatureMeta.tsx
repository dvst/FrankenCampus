import { isLegacy } from "@/lib/creatures";
import { plural, type Translate } from "@/lib/i18n/format";
import type { CreatureStatus } from "@/lib/types";
import AliveFlash from "./AliveFlash";
import LegacyBadge from "./LegacyBadge";
import StatusPill from "./StatusPill";

/**
 * Status, vote count and the Legacy marker of one card in the author grid
 * (Phase 7, req 1.8). Flashes when the last acceptance makes it alive.
 */
export default function AuthorCreatureMeta({
  status,
  votes,
  associationCount,
  className,
  t,
}: {
  status: CreatureStatus;
  votes: number;
  associationCount: number;
  className?: string;
  t: Translate;
}) {
  return (
    <p className={className}>
      <AliveFlash status={status} pill>
        <StatusPill status={status} t={t} />
      </AliveFlash>{" "}
      {plural(t, "creature.votes", votes)}
      {isLegacy(associationCount) && (
        <>
          {" "}
          <LegacyBadge t={t} />
        </>
      )}
    </p>
  );
}
