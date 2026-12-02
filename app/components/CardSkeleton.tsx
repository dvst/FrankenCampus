import styles from "./CardSkeleton.module.css";

/** Skeleton cards shown while a list streams in. */
export default function CardSkeleton({
  count = 3,
  label = "Loading…",
}: {
  count?: number;
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite">
      <span className={styles.sr}>{label}</span>
      <ul className={styles.list} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className={styles.card}>
            <span className={`${styles.bar} ${styles.title}`} />
            <span className={styles.bar} />
          </li>
        ))}
      </ul>
    </div>
  );
}
