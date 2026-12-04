// Relative imports: Vitest has no path aliases configured.
import { STATUS_STEPPER_COPY } from "../../lib/copy";
import { stepsFor } from "../../lib/stepper";
import type { CreatureStatus } from "../../lib/types";
import Tooltip, { type TooltipAlign } from "./Tooltip";
import styles from "./StatusStepper.module.css";

// Four-stage stepper on creature cards (compact) and the detail page
// (requirement 5.1 to 5.3). Every stage shows its icon and text label, and
// done/current/upcoming also differ by marker shape (check mark, solid
// outline, dashed outline), not only by colour. Each stage is focusable so
// its one-line tooltip opens on keyboard focus as well as on hover.
export default function StatusStepper({
  status,
  compact = false,
}: {
  status: CreatureStatus;
  compact?: boolean;
}) {
  const steps = stepsFor(status);
  return (
    <ol
      className={`${styles.stepper} ${compact ? styles.compact : ""}`}
      aria-label={STATUS_STEPPER_COPY.label}
    >
      {steps.map((step, i) => {
        // Keep the bubble on screen at the row edges.
        const align: TooltipAlign =
          i === 0 ? "start" : i === steps.length - 1 ? "end" : "center";
        return (
          <li
            key={step.status}
            className={`${styles.step} ${styles[step.state]}`}
            aria-current={step.state === "current" ? "step" : undefined}
          >
            <Tooltip
              content={step.tooltip}
              align={align}
              wrapTrigger
              triggerClassName={styles.trigger}
            >
              <>
                <span className={styles.marker} aria-hidden="true">
                  {step.icon}
                  {step.state === "done" && (
                    <span className={styles.check}>✓</span>
                  )}
                </span>
                <span className={styles.label}>{step.label}</span>
                <span className={styles.srOnly}>
                  {" "}
                  {STATUS_STEPPER_COPY[step.state]}
                </span>
              </>
            </Tooltip>
          </li>
        );
      })}
    </ol>
  );
}
