// Pure helpers for the status stepper (requirement 5). Relative imports so
// Vitest can load this without path aliases.
import { STATUS_STEPS } from "./copy";
import type { MessageKey, Translate } from "./i18n/format";
import type { CreatureStatus } from "./types";

export type StepState = "done" | "current" | "upcoming";

export type Step = (typeof STATUS_STEPS)[number] & {
  state: StepState;
  /** Visible label in the active language. */
  label: string;
  /** One-line tooltip in the active language. */
  tooltip: string;
};

/**
 * The four stages with their state for a creature in `status`: stages before
 * it are done, it is current, later ones are upcoming. An unknown status (not
 * expected, the database constrains it) leaves every stage upcoming.
 */
export function stepsFor(status: CreatureStatus, t: Translate): Step[] {
  const current = STATUS_STEPS.findIndex((s) => s.status === status);
  return STATUS_STEPS.map((step, i) => ({
    ...step,
    label: t(`status.${step.status}.label`),
    tooltip: t(`status.${step.status}.tooltip`),
    state:
      current === -1 || i > current
        ? "upcoming"
        : i < current
          ? "done"
          : "current",
  }));
}

/**
 * "What can I do now?" text for the detail page. `canStitch` must come from
 * the server (stitchAccess over getViewer); it only changes the wording, the
 * stitch write is re-checked in the Server Action and by the database.
 */
export function nextStepText(
  status: CreatureStatus,
  canStitch: boolean,
  t: Translate,
): string {
  if (canStitch && (status === "voted" || status === "stitching")) {
    return t(`nextStep.author.${status}`);
  }
  return t(`nextStep.student.${status}` as MessageKey);
}
