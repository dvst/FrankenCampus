import styles from "./DegreeChip.module.css";

/**
 * Degree identity chip (Phase 8, requirement 1): icon and 2-letter code on the
 * degree colour, shared by every place a degree is shown (cards, detail page,
 * degree index, lab, Act as list, comments). The text always uses dark ink
 * (--badge-ink, the same in every theme), which keeps ≥ 4.5:1 on every colour
 * in data/degrees-meta.json (lib/degree-chip.test.ts checks it).
 *
 * Screen readers hear the full degree name instead of the code; the code
 * keeps the name as a tooltip. Use `decorative` when the name is already
 * written next to the chip, so it is not read twice.
 */
export default function DegreeChip({
  icon,
  code,
  color,
  name,
  decorative = false,
  size = "sm",
}: {
  icon: string;
  code: string;
  color: string;
  name: string;
  decorative?: boolean;
  size?: "sm" | "lg";
}) {
  return (
    <span
      className={`${styles.chip} ${size === "lg" ? styles.lg : ""}`}
      style={{ background: color }}
      data-degree-chip=""
      aria-hidden={decorative || undefined}
    >
      <span aria-hidden="true">{icon}</span>
      <abbr className={styles.code} title={name} aria-hidden="true">
        {code}
      </abbr>
      {!decorative && <span className={styles.srOnly}>{name}</span>}
    </span>
  );
}
