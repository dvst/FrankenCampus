"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { credits } from "@/lib/credits.config";
import { canAnimate, isTextField } from "@/lib/credits-animation";
import { useT } from "./I18nProvider";
import styles from "./CreditsWidget.module.css";

const FOCUSABLE = "a[href], button:not([disabled])";

export default function CreditsWidget() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  const [pulsing, setPulsing] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  function close() {
    setOpen(false);
  }

  // Focus moves into the card on open and back to the button on close.
  useEffect(() => {
    if (open) {
      cardRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    } else if (wasOpen.current) {
      buttonRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  // Click outside closes the card.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (
        !cardRef.current?.contains(target) &&
        !buttonRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Attention animation: first after 60 s, then every 60 s, 2 s long.
  // Stops for the session once the card has been opened.
  useEffect(() => {
    if (everOpened) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let next: ReturnType<typeof setTimeout>;
    let stop: ReturnType<typeof setTimeout>;
    const schedule = () => {
      next = setTimeout(() => {
        if (
          canAnimate({
            cardOpened: false,
            reducedMotion: media.matches,
            tabHidden: document.visibilityState === "hidden",
            textFieldFocused: isTextField(document.activeElement),
          })
        ) {
          setPulsing(true);
          stop = setTimeout(
            () => setPulsing(false),
            credits.animationDurationMs,
          );
        }
        schedule();
      }, credits.animationIntervalMs);
    };
    schedule();
    return () => {
      clearTimeout(next);
      clearTimeout(stop);
    };
  }, [everOpened]);

  function toggle() {
    if (open) {
      close();
      return;
    }
    setEverOpened(true);
    setPulsing(false);
    setOpen(true);
  }

  function onCardKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const items = Array.from(
      cardRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [],
    );
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div className={styles.root}>
      {open && (
        <div
          ref={cardRef}
          className={styles.card}
          role="dialog"
          aria-label={t("credits.label")}
          onKeyDown={onCardKeyDown}
        >
          <p className={styles.signature}>
            {t("credits.signature")}{" "}
            <a
              href={credits.author.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {credits.author.name}
            </a>
          </p>
          <ul className={styles.links}>
            {credits.links.map((l) => (
              <li key={l.id}>
                <a href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <button type="button" className={styles.close} onClick={close}>
            {t("credits.close")}
          </button>
        </div>
      )}
      <button
        ref={buttonRef}
        type="button"
        className={`${styles.button} ${pulsing ? styles.pulse : ""}`}
        aria-label={t("credits.label")}
        aria-expanded={open}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) close();
        }}
      >
        <span aria-hidden="true">i</span>
      </button>
    </div>
  );
}
