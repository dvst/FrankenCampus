import Tooltip from "./Tooltip";
import styles from "./DisabledAction.module.css";

// An action the current role cannot use (requirement 4.3). It stays visible
// and focusable (aria-disabled, not `disabled`), so keyboard and screen-reader
// users can reach the tooltip that explains why. It has no click handler.
export default function DisabledAction({
  label,
  reason,
}: {
  label: string;
  reason: string;
}) {
  return (
    <Tooltip content={reason} align="start">
      <button type="button" aria-disabled="true" className={styles.button}>
        <span aria-hidden="true">🔒</span> {label}
      </button>
    </Tooltip>
  );
}
