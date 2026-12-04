import { Suspense } from "react";
import Link from "next/link";
import { accountsEnabled } from "@/lib/accounts";
import { getRole, getSessionKind, getViewer } from "@/lib/get-role";
import { getAssociations } from "@/lib/static-data";
import ActAsSelect from "./ActAsSelect";
import AuthControl from "./AuthControl";
import { AUTHOR_NAV_ITEM } from "@/lib/nav";
import MainNav from "./MainNav";
import NavLink from "./NavLink";
import NotificationBell from "./NotificationBell";
import RoleBadge from "./RoleBadge";
import ThemePicker from "./ThemePicker";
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
          actAsItem={
            // Mobile: the selector lives inside the menu (requirement 1.1).
            <Suspense fallback={null}>
              <ViewerActAsSelect />
            </Suspense>
          }
          authorItem={
            // The role needs the session cookie, so it streams in after the
            // static shell; students simply never get this item.
            <Suspense fallback={null}>
              <AuthorNavItem />
            </Suspense>
          }
        />
        <div className={styles.tools}>
          {/* Desktop selector; hidden below 640 px, where the menu has it. */}
          <div className={styles.actAsDesktop}>
            <Suspense fallback={<ActAsSelect value="student" options={[]} disabled />}>
              <ViewerActAsSelect />
            </Suspense>
          </div>
          {/* Same per-request role lookup as the author item; streams in too. */}
          <Suspense fallback={null}>
            <ViewerRoleBadge />
          </Suspense>
          <NotificationBell />
          <ThemePicker />
          <Suspense fallback={null}>
            <ViewerAuthControl />
          </Suspense>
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

// "Log out" or "Sign in" from the server session (Phase 7, requirement 4.1).
async function ViewerAuthControl() {
  const kind = await getSessionKind();
  return <AuthControl kind={kind} accountsEnabled={accountsEnabled()} />;
}

// Role badge next to the menu (requirement 4.1), decided on the server.
async function ViewerRoleBadge() {
  const role = await getRole();
  return <RoleBadge role={role} />;
}

// "Act as" selector with the role stored for this visitor's session.
async function ViewerActAsSelect() {
  const viewer = await getViewer();
  const value = viewer.associationIds[0] ?? "student";
  const options = getAssociations().map((a) => ({ id: a.id, name: a.name }));
  return <ActAsSelect value={value} options={options} />;
}
