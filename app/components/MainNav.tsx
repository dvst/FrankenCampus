import type { ReactNode } from "react";
import { BAR_NAV_ITEMS, type NavLabels } from "@/lib/nav";
import NavLink from "./NavLink";
import styles from "./TopBar.module.css";

// Main links (Phase 8, requirement 3.2): Creatures, Lab, Associations, and
// My association for authors. The logo links home, so there is no Home link.
// Rendered twice by the top bar: in the bar itself on wide screens
// ("bar"), and at the top of the site menu below 640 px ("menu",
// requirement 3.6). CSS shows only one of them at a time, so only one
// "Main" navigation landmark is ever exposed.
//
// `authorItem` is rendered by the server (it reads the session), so the
// "My association" entry only exists in the HTML for authors.
// `labels` come from the server in the active language (Phase 8, req 5);
// the static shell fallback gets the English ones.
export default function MainNav({
  authorItem,
  labels,
  variant = "bar",
}: {
  authorItem?: ReactNode;
  labels: NavLabels;
  variant?: "bar" | "menu";
}) {
  return (
    <nav
      aria-label={labels.main}
      className={variant === "bar" ? styles.nav : styles.menuNav}
      data-nav-variant={variant}
    >
      <ul className={variant === "bar" ? styles.list : styles.menuList}>
        {BAR_NAV_ITEMS.map((item) => (
          <li key={item.href}>
            <NavLink item={{ ...item, label: labels.items[item.href] ?? item.label }} />
          </li>
        ))}
        {authorItem}
      </ul>
    </nav>
  );
}
