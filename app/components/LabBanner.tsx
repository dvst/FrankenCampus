import Link from "next/link";
// Relative imports so Vitest (no path aliases configured) can load this module.
import {
  DEMO_COPY,
  LAB_BANNER_ACTIONS,
  LAB_ERROR_COPY,
  LAB_STATUS_COPY,
  type BannerTone,
} from "../../lib/copy";
import { fallsBackToDemo, type LabErrorCode } from "../../lib/lab-errors";
import styles from "./LabBanner.module.css";

// The lab banner is always rendered (requirement 6.11): one themed error
// banner per typed error code (6.5), and a themed status banner otherwise
// (idle, stitching, success, cancelled). Copy comes from lib/copy.ts; `message`
// is an optional server-written detail (our own text, never a provider message).

export type LabBannerState =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "success"; href: string; message?: string }
  | { kind: "cancelled" }
  | { kind: "network" }
  | { kind: "failed"; message?: string }
  | { kind: "error"; code: LabErrorCode; message?: string };

const RETRY_CODES: readonly LabErrorCode[] = [
  "model_unavailable",
  "rate_limited",
  "invalid_output",
];

function copyFor(state: LabBannerState) {
  return state.kind === "error"
    ? LAB_ERROR_COPY[state.code]
    : LAB_STATUS_COPY[state.kind];
}

const TONE_CLASS: Record<BannerTone, string> = {
  info: styles.info,
  success: styles.success,
  warning: styles.warning,
  error: styles.error,
};

export default function LabBanner({
  state,
  canRetry = false,
  demoShown = false,
  onDemo,
  onCancel,
}: {
  state: LabBannerState;
  /** Enables the Retry button (a submit button of the surrounding form). */
  canRetry?: boolean;
  /** A demo creature is on screen, so the banner says demo mode is active. */
  demoShown?: boolean;
  /** Shows (another) demo creature. Offered only for demo fallback codes. */
  onDemo?: () => void;
  /** Cancels the running request while stitching. */
  onCancel?: () => void;
}) {
  const copy = copyFor(state);
  const tone: BannerTone = copy.tone;
  const detail =
    "message" in state && state.message ? state.message : copy.body;
  const code = state.kind === "error" ? state.code : undefined;
  const offersDemo = Boolean(code && fallsBackToDemo(code) && onDemo);
  const offersRetry =
    state.kind === "network" ||
    state.kind === "failed" ||
    (code !== undefined && RETRY_CODES.includes(code));

  return (
    <div
      // Remount on every state change so assistive tech announces it.
      key={code ?? state.kind}
      className={`${styles.banner} ${TONE_CLASS[tone]}`}
      role={tone === "error" || tone === "warning" ? "alert" : "status"}
      data-lab-banner={code ?? state.kind}
    >
      <p className={styles.title}>
        <span aria-hidden="true">{copy.icon}</span> {copy.title}
      </p>
      <p className={styles.text}>{detail}</p>
      {offersDemo && demoShown && (
        <p className={styles.text}>
          <span className={styles.tag}>{DEMO_COPY.tag}</span> {DEMO_COPY.note}
        </p>
      )}
      {state.kind === "success" && (
        <p className={styles.text}>
          <Link href={state.href}>{LAB_BANNER_ACTIONS.see}</Link>
        </p>
      )}
      {(offersRetry || offersDemo || (state.kind === "pending" && onCancel)) && (
        <div className={styles.actions}>
          {offersRetry && (
            <button type="submit" className={styles.primary} disabled={!canRetry}>
              {LAB_BANNER_ACTIONS.retry}
            </button>
          )}
          {offersDemo && (
            <button type="button" className={styles.secondary} onClick={onDemo}>
              {demoShown ? LAB_BANNER_ACTIONS.anotherDemo : LAB_BANNER_ACTIONS.demo}
            </button>
          )}
          {state.kind === "pending" && onCancel && (
            <button type="button" className={styles.secondary} onClick={onCancel}>
              {LAB_BANNER_ACTIONS.cancel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
