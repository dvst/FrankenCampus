// Main menu sections and the rule that decides which one is current
// (requirement 3.1, 3.2). Kept free of React and Next.js so it can be unit
// tested.

import type { MessageKey, Translate } from "./i18n/format";

export type NavItem = {
  href: string;
  /** English label: the static shell and untranslated consumers use it. */
  label: string;
  /** Dictionary key of the label in the active language (Phase 8, requirement 5). */
  labelKey: MessageKey;
  // Path prefixes that belong to this section besides `href` itself.
  also?: readonly string[];
  authorsOnly?: boolean;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Home", labelKey: "nav.home" },
  // A degree page is the creature list for that degree.
  { href: "/creatures", label: "Creatures", labelKey: "nav.creatures", also: ["/degrees"] },
  { href: "/associations", label: "Associations", labelKey: "nav.associations" },
  { href: "/lab", label: "Lab", labelKey: "nav.lab" },
  { href: "/author", label: "My association", labelKey: "nav.myAssociation", authorsOnly: true },
];

export const AUTHOR_NAV_ITEM: NavItem = NAV_ITEMS.find((i) => i.authorsOnly)!;

const navItem = (href: string): NavItem => NAV_ITEMS.find((i) => i.href === href)!;

/**
 * Links in the top bar, left to right (Phase 8, requirement 3.2): Creatures,
 * Lab, Associations. The logo is the link home; My association is added for
 * authors only (AUTHOR_NAV_ITEM, rendered on the server).
 */
export const BAR_NAV_ITEMS: readonly NavItem[] = [
  navItem("/creatures"),
  navItem("/lab"),
  navItem("/associations"),
];

/** The item with its label in the active language. */
export function localizeNavItem(item: NavItem, t: Translate): NavItem {
  return { ...item, label: t(item.labelKey) };
}

/** Labels the server hands to MainNav: the menu button, the nav landmark and each link. */
export type NavLabels = { main: string; menu: string; items: Record<string, string> };

export function navLabels(t: Translate): NavLabels {
  return {
    main: t("nav.main"),
    menu: t("nav.menu"),
    items: Object.fromEntries(NAV_ITEMS.map((i) => [i.href, t(i.labelKey)])),
  };
}

function underPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** True when `pathname` is inside the section that `item` links to. */
export function isActivePath(pathname: string, item: NavItem): boolean {
  if (item.href === "/") return pathname === "/";
  return [item.href, ...(item.also ?? [])].some((p) => underPrefix(pathname, p));
}

/**
 * One breadcrumb. Section crumbs have a `labelKey` and Breadcrumbs shows them
 * in the active language; `label` is the English text (and the text of page
 * crumbs such as a creature title).
 */
export type Crumb = { label: string; labelKey?: MessageKey; href?: string };

export const HOME_CRUMB: Crumb = { label: "Home", labelKey: "nav.home", href: "/" };
export const CREATURES_CRUMB: Crumb = {
  label: "Creatures",
  labelKey: "nav.creatures",
  href: "/creatures",
};
export const LAB_CRUMB: Crumb = { label: "Lab", labelKey: "nav.lab", href: "/lab" };
export const AUTHOR_CRUMB: Crumb = {
  label: "My association",
  labelKey: "nav.myAssociation",
  href: "/author",
};
export const ASSOCIATIONS_CRUMB: Crumb = {
  label: "Associations",
  labelKey: "nav.associations",
  href: "/associations",
};
export const SIGN_IN_CRUMB: Crumb = { label: "Sign in", labelKey: "nav.signIn" };

/** The current-page form of a section crumb (no link). */
export function currentCrumb(crumb: Crumb): Crumb {
  return { label: crumb.label, ...(crumb.labelKey ? { labelKey: crumb.labelKey } : {}) };
}
