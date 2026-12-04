"use client";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActivePath, type NavItem } from "@/lib/nav";
import { navAnchor } from "@/lib/tour";
import styles from "./TopBar.module.css";

// Menu link that marks the current section with aria-current="page".
// With Cache Components, usePathname suspends on routes whose params are only
// known at request time, so the link renders inside its own Suspense boundary.
// The fallback is the same link without the current-page mark.
export default function NavLink({ item }: { item: NavItem }) {
  return (
    <Suspense fallback={<PlainLink href={item.href}>{item.label}</PlainLink>}>
      <ActiveLink item={item} />
    </Suspense>
  );
}

function ActiveLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = isActivePath(pathname, item);
  return (
    <PlainLink href={item.href} active={active}>
      {item.label}
    </PlainLink>
  );
}

function PlainLink({
  href,
  active = false,
  children,
}: {
  href: string;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`${styles.link} ${active ? styles.active : ""}`}
      aria-current={active ? "page" : undefined}
      // Anchor for the onboarding tour bubbles (lib/tour.ts).
      data-tour={navAnchor(href)}
    >
      {children}
    </Link>
  );
}
