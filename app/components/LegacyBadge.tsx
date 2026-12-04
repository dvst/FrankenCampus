import styles from "./LegacyBadge.module.css";

/**
 * Visible "Legacy" marker for creatures whose association count is not 2
 * (Phase 7, req 1.8). Icon plus text, never colour alone.
 */
export default function LegacyBadge() {
  return (
    <span
      className={styles.badge}
      data-testid="legacy-badge"
      title="Created before the two-association rule"
    >
      <span aria-hidden="true">🕰️</span> Legacy
    </span>
  );
}
