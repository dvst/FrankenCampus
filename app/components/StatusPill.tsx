import type { Translate } from "@/lib/i18n/format";
import type { CreatureStatus } from "@/lib/types";
import styles from "./StatusPill.module.css";

export default function StatusPill({ status, t }: { status: CreatureStatus; t: Translate }) {
  return (
    <span className={`${styles.pill} ${styles[status]}`}>{t(`status.${status}.label`)}</span>
  );
}
