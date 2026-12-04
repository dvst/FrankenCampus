"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { MENU_COPY } from "@/lib/copy";
import { NAV_ITEMS } from "@/lib/nav";
import NavLink from "./NavLink";
import styles from "./TopBar.module.css";

// Main menu (requirement 3.1 to 3.3). On wide screens the links are always
// shown. Below 640 px they collapse behind a button with aria-expanded;
// Escape closes the menu and returns focus to the button, and following a
// link or clicking outside closes it too.
//
// `authorItem` is rendered by the server (it reads the session), so the
// "My association" entry only exists in the HTML for authors.
export default function MainNav({
  authorItem,
  actAsItem,
}: {
  authorItem?: ReactNode;
  /** "Act as" selector, shown inside the menu on small screens only. */
  actAsItem?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!navRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && open) {
      setOpen(false);
      buttonRef.current?.focus();
    }
  }

  function onListClick(event: MouseEvent<HTMLUListElement>) {
    if ((event.target as HTMLElement).closest("a")) setOpen(false);
  }

  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className={styles.nav}
      onKeyDown={onKeyDown}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.menuButton}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true">{open ? "✕" : "☰"}</span> {MENU_COPY.button}
      </button>
      <ul
        id={listId}
        className={`${styles.list} ${open ? styles.open : ""}`}
        onClick={onListClick}
      >
        {NAV_ITEMS.filter((item) => !item.authorsOnly).map((item) => (
          <li key={item.href}>
            <NavLink item={item} />
          </li>
        ))}
        {authorItem}
        {actAsItem && <li className={styles.actAsMobile}>{actAsItem}</li>}
      </ul>
    </nav>
  );
}
