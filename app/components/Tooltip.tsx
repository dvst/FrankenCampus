"use client";

import {
  cloneElement,
  useEffect,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import styles from "./Tooltip.module.css";

// Small accessible tooltip, shared by the role badge, disabled actions and
// the status stepper.
//
// - `children` must be ONE focusable element (a button, a link or an element
//   with tabIndex={0}); it gets aria-describedby pointing at the tooltip.
// - Shown on hover and on keyboard focus; hidden on leave and blur.
// - Escape dismisses it while it is open (WCAG 1.4.13); it shows again on the
//   next hover or focus.
// - The tooltip sits inside the wrapper, so the pointer can move onto it
//   without it closing.
// - The tooltip text is always in the HTML (hidden until shown), so screen
//   readers get the description even before it is displayed. The fade-in only
//   runs with prefers-reduced-motion: no-preference (see the CSS module).

type TriggerProps = { "aria-describedby"?: string };

export type TooltipAlign = "start" | "center" | "end";

export default function Tooltip({
  content,
  children,
  align = "center",
}: {
  content: ReactNode;
  children: ReactElement<TriggerProps>;
  align?: TooltipAlign;
}) {
  const id = useId();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const open = (hover || focus) && !dismissed;

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setDismissed(true);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const describedBy = [children.props["aria-describedby"], id]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      className={styles.wrapper}
      onPointerEnter={() => {
        setHover(true);
        setDismissed(false);
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={() => {
        setFocus(true);
        setDismissed(false);
      }}
      onBlur={() => setFocus(false)}
    >
      {cloneElement(children, { "aria-describedby": describedBy })}
      <span
        id={id}
        role="tooltip"
        className={`${styles.tooltip} ${styles[align]}`}
        hidden={!open}
      >
        <span className={styles.bubble}>{content}</span>
      </span>
    </span>
  );
}
