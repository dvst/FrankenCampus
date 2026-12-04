"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Association } from "@/lib/types";
import { useT } from "./I18nProvider";
import styles from "./AssociationInfo.module.css";

/**
 * "ⓘ More" button that opens a small non-modal popover with `about` and
 * `brings` (requirement 5.4). Enter or Space opens it and moves focus into
 * it; Escape closes it and returns focus to the button; a click outside or
 * Tab out of the popover closes it too.
 */
export default function AssociationInfo({
  association,
}: {
  association: Pick<Association, "name" | "about" | "brings">;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const popId = useId();

  useEffect(() => {
    if (!open) return;
    popRef.current?.focus();
    function onPointerDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  }

  return (
    <div
      ref={rootRef}
      className={styles.root}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          close(true);
        }
      }}
      onBlur={(e) => {
        if (open && !rootRef.current?.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-expanded={open}
        aria-controls={popId}
        aria-label={t("association.moreAbout", { name: association.name })}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true">ⓘ</span> {t("association.more")}
      </button>
      <div
        ref={popRef}
        id={popId}
        role="dialog"
        aria-label={t("association.aboutName", { name: association.name })}
        tabIndex={-1}
        hidden={!open}
        className={styles.popover}
      >
        <p className={styles.text}>{association.about}</p>
        <p className={styles.text}>
          <strong>{t("association.brings")}</strong> {association.brings}
        </p>
      </div>
    </div>
  );
}
