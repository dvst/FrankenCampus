import { Suspense } from "react";
import Link from "next/link";
import { getRole } from "@/lib/get-role";
import { AUTHOR_NAV_ITEM } from "@/lib/nav";
import MainNav from "./MainNav";
import NavLink from "./NavLink";
import NotificationBell from "./NotificationBell";
import RoleBadge from "./RoleBadge";
import styles from "./TopBar.module.css";

// Sticky top bar with the main menu (requirement 3). Part of the root layout,
// so it also frames the 404 and error pages.
export default function TopBar() {
  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          FrankenCampus
        </Link>
        <MainNav
          authorItem={
            // The role needs the session cookie, so it streams in after the
            // static shell; students simply never get this item.
            <Suspense fallback={null}>
              <AuthorNavItem />
            </Suspense>
          }
        />
        <div className={styles.tools}>
          {/* Same per-request role lookup as the author item; streams in too. */}
          <Suspense fallback={null}>
            <ViewerRoleBadge />
          </Suspense>
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}

// Decided on the server from association_authors (requirement 4.4).
async function AuthorNavItem() {
  const role = await getRole();
  if (role !== "author") return null;
  return (
    <li>
      <NavLink item={AUTHOR_NAV_ITEM} />
    </li>
  );
}

// Role badge next to the menu (requirement 4.1), decided on the server.
async function ViewerRoleBadge() {
  const role = await getRole();
  return <RoleBadge role={role} />;
}
