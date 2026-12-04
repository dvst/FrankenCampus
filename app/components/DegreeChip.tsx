import styles from "./DegreeChip.module.css";

/**
 * Degree identity chip (Phase 8, requirement 1): icon and 2-letter code on the
 * degree colour. The text always uses dark ink (--badge-ink), which keeps
 * ≥ 4.5:1 on every degree colour in every theme. The icon is decorative; the
 * code is read aloud and the full degree name is in the title.
 */
export default function DegreeChip({
  icon,
  code,
  color,
  name,
}: {
  icon: string;
  code: string;
  color: string;
  name: string;
}) {
  return (
    <span className={styles.chip} style={{ background: color }}>
      <span aria-hidden="true">{icon}</span>
      <abbr className={styles.code} title={name}>
        {code}
      </abbr>
    </span>
  );
}
