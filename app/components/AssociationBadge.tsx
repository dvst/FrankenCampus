import type { Association } from "@/lib/types";
import styles from "./AssociationBadge.module.css";

export type BadgeSize = "sm" | "md" | "lg";

// Pick black or white text depending on the background's perceived brightness.
// Returns theme-independent CSS variables (--badge-ink, --badge-paper in globals.css).
function textColor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "var(--badge-paper)";
  const n = parseInt(m[1], 16);
  const lum = luminance((n >> 16) & 255, (n >> 8) & 255, n & 255);
  // WCAG contrast of black text vs white text; take the better one (always >= 4.58).
  const withBlack = (lum + 0.05) / 0.05;
  const withWhite = 1.05 / (lum + 0.05);
  return withBlack >= withWhite ? "var(--badge-ink)" : "var(--badge-paper)";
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
      title={`${association.name}: ${association.tagline}`}
      aria-label={association.name}
      className={`${styles.badge} ${styles[size]}`}
      style={{
        background: association.color,
        color: textColor(association.color),
      }}
    >
      <span aria-hidden="true">{association.initials}</span>
    </span>
  );
}
