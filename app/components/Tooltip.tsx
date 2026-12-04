"use client";

import {
  cloneElement,
  isValidElement,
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
// - With `wrapTrigger`, `children` is plain content and the tooltip renders
//   the single focusable <span tabIndex={0}> trigger itself (optionally styled
//   with `triggerClassName`). Server components should use this form, because
//   server-sent children may reach a client component as an unresolved
//   reference with no `props`.
// - Otherwise a resolved element child (a button, a link or an element with
//   tabIndex={0}) gets aria-describedby merged in via cloneElement.
// - Any other child (string, lazy reference, ...) is placed in a single
//   focusable wrapper span, so there is still exactly one tab stop and the
//   component never throws.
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
  wrapTrigger = false,
  triggerClassName,
}: {
  content: ReactNode;
  children: ReactNode;
  align?: TooltipAlign;
  wrapTrigger?: boolean;
  triggerClassName?: string;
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

  let trigger: ReactNode;
  if (!wrapTrigger && isValidElement<TriggerProps>(children) && children.props) {
    const describedBy = [children.props["aria-describedby"], id]
      .filter(Boolean)
      .join(" ");
    trigger = cloneElement(children as ReactElement<TriggerProps>, {
      "aria-describedby": describedBy,
    });
  } else {
    trigger = (
      <span tabIndex={0} aria-describedby={id} className={triggerClassName}>
        {children}
      </span>
    );
  }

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
      {trigger}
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
