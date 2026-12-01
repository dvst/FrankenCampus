import type { Association } from "@/lib/types";
import styles from "./AssociationBadge.module.css";

export type BadgeSize = "sm" | "md" | "lg";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0].toUpperCase())
    .join("");
}

// Pick black or white text depending on the background's perceived brightness.
function textColor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#fff";
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#111" : "#fff";
}

export default function AssociationBadge({
  association,
  size = "md",
}: {
  association: Association;
  size?: BadgeSize;
}) {
  return (
    <span
      role="img"
      title={association.displayName}
      aria-label={association.displayName}
      className={`${styles.badge} ${styles[size]}`}
      style={{
        background: association.color,
        color: textColor(association.color),
      }}
    >
      <span aria-hidden="true">{initials(association.displayName)}</span>
    </span>
  );
}
