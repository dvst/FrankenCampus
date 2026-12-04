import type { Association } from "@/lib/types";
import AssociationBadge from "./AssociationBadge";
import styles from "./PairSummary.module.css";

/** The chosen pair above the submit button, e.g. "AM + GH" (requirement 3.5). */
export default function PairSummary({
  selected,
  size = 2,
}: {
  selected: Association[];
  size?: number;
}) {
  const label =
    selected.length === 0
      ? `No associations chosen yet (choose ${size}).`
      : selected.map((a) => a.name).join(" + ");
  return (
    <div className={styles.summary} role="status" aria-label={`Selected pair: ${label}`}>
      {selected.length === 0 ? (
        <span className={styles.empty}>Choose {size} associations</span>
      ) : (
        <>
          {selected.map((a, i) => (
            <span key={a.id} className={styles.item}>
              {i > 0 && <span className={styles.plus}>+</span>}
              <AssociationBadge association={a} size="sm" />
              <span>{a.initials}</span>
            </span>
          ))}
          {selected.length < size && (
            <span className={styles.empty}>
              {" "}
              + {size - selected.length} more to choose
            </span>
          )}
        </>
      )}
    </div>
  );
}
