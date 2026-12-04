import Link from "next/link";
// Relative imports so Vitest (no path aliases configured) can load this module.
import { LAB_ERROR_BANNERS, LAB_STATUS_BANNERS, type BannerTone } from "../../lib/copy";
import { tMessage, type LocalizedMessage, type MessageKey, type Translate } from "../../lib/i18n/format";
import { fallsBackToDemo, type LabErrorCode } from "../../lib/lab-errors";
import styles from "./LabBanner.module.css";

// The lab banner is always rendered (requirement 6.11): one themed error
// banner per typed error code (6.5), and a themed status banner otherwise
// (idle, stitching, success, cancelled). Titles and bodies are lab.errors.*
// and lab.states.* in messages/*.json; `message` is an optional server-chosen
// detail (a dictionary key, never a provider message).

export type LabBannerState =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "success"; href: string; message?: LocalizedMessage }
  | { kind: "cancelled" }
  | { kind: "network" }
  | { kind: "failed"; message?: LocalizedMessage }
  | { kind: "error"; code: LabErrorCode; message?: LocalizedMessage };

const RETRY_CODES: readonly LabErrorCode[] = [
  "model_unavailable",
  "rate_limited",
  "invalid_output",
];

function copyFor(state: LabBannerState): { icon: string; tone: BannerTone; base: string } {
  return state.kind === "error"
    ? { ...LAB_ERROR_BANNERS[state.code], base: `lab.errors.${state.code}` }
    : { ...LAB_STATUS_BANNERS[state.kind], base: `lab.states.${state.kind}` };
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
  t,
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
  t: Translate;
}) {
  const copy = copyFor(state);
  const tone: BannerTone = copy.tone;
  const title = t(`${copy.base}.title` as MessageKey);
  const detail =
    "message" in state && state.message
      ? tMessage(t, state.message)
      : t(`${copy.base}.body` as MessageKey);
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
        <span aria-hidden="true">{copy.icon}</span> {title}
      </p>
      <p className={styles.text}>{detail}</p>
      {offersDemo && demoShown && (
        <p className={styles.text}>
          <span className={styles.tag}>{t("demo.tag")}</span> {t("demo.note")}
        </p>
      )}
      {state.kind === "success" && (
        <p className={styles.text}>
          <Link href={state.href}>{t("lab.actions.see")}</Link>
        </p>
      )}
      {(offersRetry || offersDemo || (state.kind === "pending" && onCancel)) && (
        <div className={styles.actions}>
          {offersRetry && (
            <button type="submit" className={styles.primary} disabled={!canRetry}>
              {t("lab.actions.retry")}
            </button>
          )}
          {offersDemo && (
            <button type="button" className={styles.secondary} onClick={onDemo}>
              {demoShown ? t("lab.actions.anotherDemo") : t("lab.actions.demo")}
            </button>
          )}
          {state.kind === "pending" && onCancel && (
            <button type="button" className={styles.secondary} onClick={onCancel}>
              {t("lab.actions.cancel")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
