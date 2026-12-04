// Relative imports: Vitest has no path aliases configured.
import type { Translate } from "../../lib/i18n/format";
import { stepsFor } from "../../lib/stepper";
import type { CreatureStatus } from "../../lib/types";
import Tooltip, { type TooltipAlign } from "./Tooltip";
import styles from "./StatusStepper.module.css";

// Four-stage stepper on creature cards (compact) and the detail page
// (requirement 5.1 to 5.3). Every stage shows its icon and text label, and
// done/current/upcoming also differ by marker shape (check mark, solid
// outline, dashed outline), not only by colour. Each stage is focusable so
// its one-line tooltip opens on keyboard focus as well as on hover.
//
// `t` comes from the parent (getT() on the server, useT() in the browser), so
// the stepper renders in either without hooks.
export default function StatusStepper({
  status,
  compact = false,
  t,
}: {
  status: CreatureStatus;
  compact?: boolean;
  t: Translate;
}) {
  const steps = stepsFor(status, t);
  return (
    <ol
      className={`${styles.stepper} ${compact ? styles.compact : ""}`}
      aria-label={t("stepper.label")}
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
                  {t(`stepper.${step.state}`)}
                </span>
              </>
            </Tooltip>
          </li>
        );
      })}
    </ol>
  );
}
