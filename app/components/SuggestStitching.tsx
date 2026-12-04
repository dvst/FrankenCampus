import { LAB_PICK_COPY } from "../../lib/copy";
import styles from "./SuggestStitching.module.css";

// Shown while Suggest waits for the 3 suggestions (Phase 8, req 9.3). The
// pairs are not known yet, so three empty card outlines are joined by a seam
// and a needle runs along it. The markup and default CSS are the final, still
// composition; the needle and the stitch pulse only move inside
// `prefers-reduced-motion: no-preference`, using transform and opacity only.
// One labelled image: the status line under Suggest is the live region.
export default function SuggestStitching() {
  return (
    <div className={styles.wrap} role="img" aria-label={LAB_PICK_COPY.stitching}>
      <div className={styles.row} aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className={styles.slot} />
        ))}
        <span className={styles.seam}>
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className={styles.stitch} style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </span>
        <span className={styles.needle}>🪡</span>
      </div>
      <p className={styles.caption} aria-hidden="true">
        {LAB_PICK_COPY.stitching}
      </p>
    </div>
  );
}
