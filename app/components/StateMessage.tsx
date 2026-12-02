import type { ReactNode } from "react";
import styles from "./StateMessage.module.css";

/**
 * Themed message for empty and error states. The icon and the title carry the
 * meaning, so no state relies on colour alone.
 */
export default function StateMessage({
  icon,
  title,
  tone = "neutral",
  alert = false,
  children,
}: {
  icon: string;
  title: string;
  tone?: "neutral" | "danger";
  alert?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className={`${styles.box} ${tone === "danger" ? styles.danger : ""}`}
      role={alert ? "alert" : undefined}
    >
      <p className={styles.title}>
        <span aria-hidden="true">{icon}</span> {title}
      </p>
      {children}
    </div>
  );
}
