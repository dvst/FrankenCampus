import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { accountsEnabled } from "@/lib/accounts";
import { getPersona, getRole, getSessionKind } from "@/lib/get-role";
import { getLocale, getT } from "@/lib/i18n/server";
import type { Namespace } from "@/lib/i18n/translate";
import { plainStudent } from "@/lib/persona";
import { getPersonaOptions } from "@/lib/persona-catalog";
import AuthControl from "./AuthControl";
import { AUTHOR_NAV_ITEM, localizeNavItem, navLabels } from "@/lib/nav";
import { EnglishI18n, STATIC_T } from "./Localized";
import MainNav from "./MainNav";
import NavLink from "./NavLink";
import NotificationBell from "./NotificationBell";
import PersonaPill from "./PersonaPill";
import SiteMenu from "./SiteMenu";
import styles from "./TopBar.module.css";

// Lean top bar (Phase 8, requirement 3): one row, 56 px. Left to right: the
// logo (the link home), the main links, the persona pill and one menu button
// (theme, language, tour, reset). On small screens the links move into the
// menu. Part of the root layout, so it also frames the 404 and error pages.
//
// The language and the session are only known at request time, so the
// translated and per-visitor parts stream in; the static shell shows the
// English links, a disabled pill and an English menu button.
export default function TopBar() {
  // The role needs the session cookie, so it streams in after the static
  // shell; students simply never get this item.
  const authorItem = (
    <Suspense fallback={null}>
      <AuthorNavItem />
    </Suspense>
  );
  const englishLabels = navLabels(STATIC_T);
  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          FrankenCampus
        </Link>
        <Suspense fallback={<MainNav labels={englishLabels} />}>
          <LocalizedMainNav authorItem={authorItem} />
        </Suspense>
        <div className={styles.tools}>
          {/* Requirement 3.3: the persona pill replaces the role badge and
              the Act as select; it stays in the bar on mobile (icon only). */}
          <Suspense
            fallback={
              <EnglishI18n namespaces={PERSONA_NAMESPACES}>
                <PersonaPill persona={plainStudent(STATIC_T)} options={[]} disabled />
              </EnglishI18n>
            }
          >
            <ViewerPersonaPill />
          </Suspense>
          {/* Renders nothing until a session exists, so no static fallback. */}
          <Suspense fallback={null}>
            <NotificationBell />
          </Suspense>
          <Suspense
            fallback={
              <EnglishI18n namespaces={MENU_NAMESPACES}>
                <SiteMenu nav={<MainNav variant="menu" labels={englishLabels} />} />
              </EnglishI18n>
            }
          >
            <SiteMenu
              nav={
                <Suspense fallback={<MainNav variant="menu" labels={englishLabels} />}>
                  <LocalizedMainNav authorItem={authorItem} variant="menu" />
                </Suspense>
              }
              account={
                <Suspense fallback={null}>
                  <ViewerAuthControl />
                </Suspense>
              }
            />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

// Link labels in the active language (Phase 8, requirement 5).
async function LocalizedMainNav({
  authorItem,
  variant,
}: {
  authorItem: ReactNode;
  variant?: "bar" | "menu";
}) {
  const t = await getT();
  return <MainNav authorItem={authorItem} labels={navLabels(t)} variant={variant} />;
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

// "Reset my demo identity" (or, with real accounts, "Log out" / "Sign in"),
// inside the site menu (Phase 8, requirement 3.4).
async function ViewerAuthControl() {
  const kind = await getSessionKind();
  return <AuthControl kind={kind} accountsEnabled={accountsEnabled()} inline />;
}

// Dictionary groups PersonaPill reads (sent in English with the static shell).
const PERSONA_NAMESPACES = ["persona", "role", "actAs"] as const satisfies readonly Namespace[];
// Dictionary groups the site menu reads before the visitor's language is known.
const MENU_NAMESPACES = ["menu", "theme", "language"] as const satisfies readonly Namespace[];

// Persona stored for this visitor's session (Phase 8, requirement 6), with the
// list in the active language.
async function ViewerPersonaPill() {
  const [persona, locale] = await Promise.all([getPersona(), getLocale()]);
  return <PersonaPill persona={persona} options={getPersonaOptions(locale)} />;
}
