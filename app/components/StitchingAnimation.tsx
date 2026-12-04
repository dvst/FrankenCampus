import type { CSSProperties } from "react";
// Relative imports: Vitest has no path aliases configured.
import { stitchingLabel } from "../../lib/copy";
import type { Translate } from "../../lib/i18n/format";
import { displayAssociations } from "../../lib/creatures";
import { getAssociations } from "../../lib/static-data";
import AssociationBadge from "./AssociationBadge";
import styles from "./StitchingAnimation.module.css";

// Shown while the lab generates (requirement 8.4): the selected association
// badges slide together and a dashed stitch line runs between them. The
// markup and the default CSS are the final composition; the slide and the
// moving stitches only exist inside `prefers-reduced-motion: no-preference`,
// so with reduced motion every badge sits still in its final place (8.6).
//
// The lab banner already announces "Stitching…" in a live region, so this
// display is a labelled image instead of a second live region: screen readers
// get the names of the associations being stitched, without a double
// announcement. The badges and stitches inside are decorative.

const ASSOCIATION_BY_ID = new Map(getAssociations().map((a) => [a.id, a]));

/** Distance each badge starts from its final place, in rem per step from the centre. */
const SLIDE_STEP_REM = 1.75;

// A creature is a pair (phase 7, requirement 1.5): the 2 badges meet across a
// longer seam (see `[data-pair]` in the CSS). Other counts (a legacy selection
// or a single pick) keep the generic layout.

export default function StitchingAnimation({
  associationIds,
  t,
}: {
  associationIds: readonly string[];
  t: Translate;
}) {
  const picked = displayAssociations(associationIds).flatMap((id) => {
    const a = ASSOCIATION_BY_ID.get(id);
    return a ? [a] : [];
  });
  if (picked.length === 0) return null;
  const centre = (picked.length - 1) / 2;

  return (
    <div
      className={styles.stitching}
      role="img"
      aria-label={stitchingLabel(
        picked.map((a) => a.name),
        t,
      )}
      data-stitching-count={picked.length}
      data-pair={picked.length === 2 ? "" : undefined}
    >
      <div className={styles.row} aria-hidden="true">
        {picked.map((a, i) => (
          <span key={a.id} className={styles.group}>
            {i > 0 && <span className={styles.stitch} data-stitch="" />}
            <span
              className={styles.piece}
              data-association={a.id}
              style={
                {
                  "--stitch-from": `${(i - centre) * SLIDE_STEP_REM}rem`,
                } as CSSProperties
              }
            >
              <AssociationBadge association={a} size="lg" />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
