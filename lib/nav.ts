// Main menu sections and the rule that decides which one is current
// (requirement 3.1, 3.2). Kept free of React and Next.js so it can be unit
// tested.

export type NavItem = {
  href: string;
  label: string;
  // Path prefixes that belong to this section besides `href` itself.
  also?: readonly string[];
  authorsOnly?: boolean;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Home" },
  // A degree page is the creature list for that degree.
  { href: "/creatures", label: "Creatures", also: ["/degrees"] },
  { href: "/associations", label: "Associations" },
  { href: "/lab", label: "Lab" },
  { href: "/author", label: "My association", authorsOnly: true },
];

export const AUTHOR_NAV_ITEM: NavItem = NAV_ITEMS.find((i) => i.authorsOnly)!;

function underPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** True when `pathname` is inside the section that `item` links to. */
export function isActivePath(pathname: string, item: NavItem): boolean {
  if (item.href === "/") return pathname === "/";
  return [item.href, ...(item.also ?? [])].some((p) => underPrefix(pathname, p));
}

export type Crumb = { label: string; href?: string };

export const HOME_CRUMB: Crumb = { label: "Home", href: "/" };
export const CREATURES_CRUMB: Crumb = { label: "Creatures", href: "/creatures" };
export const LAB_CRUMB: Crumb = { label: "Lab", href: "/lab" };
export const AUTHOR_CRUMB: Crumb = { label: "My association", href: "/author" };
export const ASSOCIATIONS_CRUMB: Crumb = {
  label: "Associations",
  href: "/associations",
};
