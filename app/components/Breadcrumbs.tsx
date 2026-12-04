import Link from "next/link";
import type { Translate } from "@/lib/i18n/format";
import type { Crumb } from "@/lib/nav";
import styles from "./Breadcrumbs.module.css";

// Breadcrumb trail for inner pages (requirement 3.2). The last crumb is the
// current page: plain text with aria-current="page". Separators are hidden
// from screen readers.
// Section crumbs carry a dictionary key and are shown in the active language;
// page crumbs (a degree, a creature title) pass their text as is.
export default function Breadcrumbs({
  items,
  t,
}: {
  items: readonly Crumb[];
  t: Translate;
}) {
  if (items.length === 0) return null;
  const last = items.length - 1;
  return (
    <nav aria-label={t("nav.breadcrumb")} className={styles.nav}>
      <ol className={styles.list}>
        {items.map((item, i) => {
          const text = item.labelKey ? t(item.labelKey) : item.label;
          return (
          <li key={`${i}-${item.label}`} className={styles.item}>
            {i === last || !item.href ? (
              <span aria-current={i === last ? "page" : undefined}>
                {text}
              </span>
            ) : (
              <Link href={item.href}>{text}</Link>
            )}
            {i < last && (
              <span className={styles.separator} aria-hidden="true">
                ›
              </span>
            )}
          </li>
          );
        })}
      </ol>
    </nav>
  );
}
