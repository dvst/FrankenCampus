// Relative imports: Vitest has no path aliases configured.
import { ROLE_COPY } from "../../lib/copy";
import type { Role } from "../../lib/role";
import Tooltip from "./Tooltip";
import styles from "./RoleBadge.module.css";

// Role badge next to the menu (requirement 4.1, 4.2). The role is decided on
// the server (lib/get-role.ts); this only displays it. The badge is focusable
// so keyboard users can reach the tooltip with the one-line description.
export default function RoleBadge({ role }: { role: Role }) {
  const copy = ROLE_COPY[role];
  return (
    <Tooltip
      content={copy.can}
      align="end"
      wrapTrigger
      triggerClassName={`${styles.badge} ${styles[role]}`}
    >
      <>
        <span className={styles.srOnly}>{ROLE_COPY.prefix} </span>
        <span aria-hidden="true">{copy.icon}</span> {copy.label}
      </>
    </Tooltip>
  );
}
