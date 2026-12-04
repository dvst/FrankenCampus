import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { accountsEnabled } from "@/lib/accounts";
import { getPersona, getRole, getSessionKind } from "@/lib/get-role";
import { getT } from "@/lib/i18n/server";
import { PLAIN_STUDENT } from "@/lib/persona";
import { getPersonaOptions } from "@/lib/persona-catalog";
import AuthControl from "./AuthControl";
import { AUTHOR_NAV_ITEM, localizeNavItem, navLabels } from "@/lib/nav";
import LanguageSwitcher, { LanguageSwitch } from "./LanguageSwitcher";
import MainNav from "./MainNav";
import NavLink from "./NavLink";
import NotificationBell from "./NotificationBell";
import PersonaPill from "./PersonaPill";
import ThemePicker from "./ThemePicker";
import styles from "./TopBar.module.css";

// Sticky top bar with the main menu (requirement 3). Part of the root layout,
// so it also frames the 404 and error pages.
//
// Phase 8 (req 5): the language is only known at request time, so the
// translated menu streams in; the static shell shows the English menu, which
// English visitors never see change.
export default function TopBar() {
  const authorItem = (
    // The role needs the session cookie, so it streams in after the
    // static shell; students simply never get this item.
    <Suspense fallback={null}>
      <AuthorNavItem />
    </Suspense>
  );
  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          FrankenCampus
        </Link>
        <Suspense fallback={<MainNav />}>
          <LocalizedMainNav authorItem={authorItem} />
        </Suspense>
        <div className={styles.tools}>
          {/* Phase 8 (req 3.3): the persona pill replaces the role badge and
              the Act as select; it stays in the bar on mobile (icon only). */}
          <Suspense fallback={<PersonaPill persona={PLAIN_STUDENT} options={[]} disabled />}>
            <ViewerPersonaPill />
          </Suspense>
          <NotificationBell />
          <ThemePicker />
          {/* Task 8 moves the switcher into the site menu. */}
          <Suspense fallback={<LanguageSwitch locale={null} label="Language" disabled />}>
            <LanguageSwitcher />
          </Suspense>
          <Suspense fallback={null}>
            <ViewerAuthControl />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

// Menu labels in the active language (Phase 8, requirement 5).
async function LocalizedMainNav({ authorItem }: { authorItem: ReactNode }) {
  const t = await getT();
  return <MainNav authorItem={authorItem} labels={navLabels(t)} />;
}

// Decided on the server from association_authors (requirement 4.4).
async function AuthorNavItem() {
  const [role, t] = await Promise.all([getRole(), getT()]);
  if (role !== "author") return null;
  return (
    <li>
      <NavLink item={localizeNavItem(AUTHOR_NAV_ITEM, t)} />
    </li>
  );
}

// "Log out" or "Sign in" from the server session (Phase 7, requirement 4.1).
async function ViewerAuthControl() {
  const kind = await getSessionKind();
  return <AuthControl kind={kind} accountsEnabled={accountsEnabled()} />;
}

// Persona stored for this visitor's session (Phase 8, requirement 6).
async function ViewerPersonaPill() {
  const persona = await getPersona();
  return <PersonaPill persona={persona} options={getPersonaOptions()} />;
}
