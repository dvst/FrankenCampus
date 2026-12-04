import type { Translate } from "@/lib/i18n/format";
import styles from "./LegacyBadge.module.css";

/**
 * Visible "Legacy" marker for creatures whose association count is not 2
 * (Phase 7, req 1.8). Icon plus text, never colour alone.
 */
export default function LegacyBadge({ t }: { t: Translate }) {
  return (
    <span
      className={styles.badge}
      data-testid="legacy-badge"
      title={t("creature.legacyTitle")}
    >
      <span aria-hidden="true">🕰️</span> {t("creature.legacy")}
    </span>
  );
}
