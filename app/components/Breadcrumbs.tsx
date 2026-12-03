import Link from "next/link";
import type { Crumb } from "@/lib/nav";
import styles from "./Breadcrumbs.module.css";

// Breadcrumb trail for inner pages (requirement 3.2). The last crumb is the
// current page: plain text with aria-current="page". Separators are hidden
// from screen readers.
export default function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  if (items.length === 0) return null;
  const last = items.length - 1;
  return (
    <nav aria-label="Breadcrumb" className={styles.nav}>
      <ol className={styles.list}>
        {items.map((item, i) => (
          <li key={`${i}-${item.label}`} className={styles.item}>
            {i === last || !item.href ? (
              <span aria-current={i === last ? "page" : undefined}>
                {item.label}
              </span>
            ) : (
              <Link href={item.href}>{item.label}</Link>
            )}
            {i < last && (
              <span className={styles.separator} aria-hidden="true">
                ›
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
