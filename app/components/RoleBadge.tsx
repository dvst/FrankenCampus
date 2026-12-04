// Relative imports: Vitest has no path aliases configured.
import { ICONS } from "../../lib/copy";
import type { Translate } from "../../lib/i18n/format";
import type { Role } from "../../lib/role";
import Tooltip from "./Tooltip";
import styles from "./RoleBadge.module.css";

// Role badge next to the menu (requirement 4.1, 4.2). The role is decided on
// the server (lib/get-role.ts); this only displays it. The badge is focusable
// so keyboard users can reach the tooltip with the one-line description.
export default function RoleBadge({ role, t }: { role: Role; t: Translate }) {
  return (
    <Tooltip
      content={t(`role.${role}.can`)}
      align="end"
      wrapTrigger
      triggerClassName={`${styles.badge} ${styles[role]}`}
    >
      <>
        <span className={styles.srOnly}>{t("role.prefix")} </span>
        <span aria-hidden="true">{ICONS[role]}</span> {t(`role.${role}.label`)}
      </>
    </Tooltip>
  );
}
