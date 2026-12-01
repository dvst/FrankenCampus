import type { CreatureStatus } from "@/lib/types";
import styles from "./StatusStepper.module.css";

const STEPS: { status: CreatureStatus; label: string }[] = [
  { status: "proposed", label: "Proposed" },
  { status: "voted", label: "Voted" },
  { status: "stitching", label: "Stitching" },
  { status: "alive", label: "Alive" },
];

export default function StatusStepper({ status }: { status: CreatureStatus }) {
  const currentIndex = STEPS.findIndex((s) => s.status === status);
  return (
    <ol className={styles.stepper} aria-label="Creature status">
      {STEPS.map((step, i) => {
        const state =
          i < currentIndex ? "done" : i === currentIndex ? "current" : "upcoming";
        return (
          <li
            key={step.status}
            className={`${styles.step} ${styles[state]}`}
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className={styles.marker} aria-hidden="true">
              {state === "done" ? "✓" : i + 1}
            </span>
            <span>{step.label}</span>
            {state === "done" && <span className={styles.srOnly}> (done)</span>}
          </li>
        );
      })}
    </ol>
  );
}
