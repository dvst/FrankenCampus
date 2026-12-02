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
  const lum = luminance((n >> 16) & 255, (n >> 8) & 255, n & 255);
  // WCAG contrast of black text vs white text; take the better one (always >= 4.58).
  const withBlack = (lum + 0.05) / 0.05;
  const withWhite = 1.05 / (lum + 0.05);
  return withBlack >= withWhite ? "#000" : "#fff";
}

function luminance(r: number, g: number, b: number): number {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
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
