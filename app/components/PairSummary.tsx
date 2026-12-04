import type { Translate } from "@/lib/i18n/format";
import type { Association } from "@/lib/types";
import AssociationBadge from "./AssociationBadge";
import styles from "./PairSummary.module.css";

/** The chosen pair above the submit button, e.g. "AM + GH" (requirement 3.5). */
export default function PairSummary({
  selected,
  size = 2,
  t,
}: {
  selected: Association[];
  size?: number;
  t: Translate;
}) {
  const label =
    selected.length === 0
      ? t("pair.none", { size })
      : selected.map((a) => a.name).join(" + ");
  return (
    <div className={styles.summary} role="status" aria-label={t("pair.label", { pair: label })}>
      {selected.length === 0 ? (
        <span className={styles.empty}>{t("pair.choose", { size })}</span>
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
              {t("pair.more", { count: size - selected.length })}
            </span>
          )}
        </>
      )}
    </div>
  );
}
