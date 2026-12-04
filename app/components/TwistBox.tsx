import styles from "./TwistBox.module.css";

/**
 * Highlighted "The twist" box (Phase 7, req 3.5). The meaning is in the
 * visible heading text; the border colour and the ⚡ icon only decorate it.
 * Renders nothing for legacy, seed and demo creatures without a twist.
 */
export default function TwistBox({ twist }: { twist?: string | null }) {
  const text = twist?.trim();
  if (!text) return null;
  return (
    <aside className={styles.box} aria-labelledby="twist-heading">
      <h3 id="twist-heading" className={styles.title}>
        <span className={styles.icon} aria-hidden="true">
          ⚡
        </span>
        The twist
      </h3>
      <p className={styles.text}>{text}</p>
    </aside>
  );
}
