"use client";
import { useEffect, useRef, useState } from "react";
import {
  celebrationContent,
  linkUrl,
  type CelebrationKind,
} from "@/lib/credits.config";
import { useT } from "./I18nProvider";
import styles from "./CelebrationMessage.module.css";

const HIDE_AFTER_MS = 10_000;

// A dismissible invitation. Never takes focus. Hides after 10 s, paused while
// hovered or focused. The caller decides when to render it (once per session).
export default function CelebrationMessage({
  kind,
  onDismiss,
}: {
  kind: CelebrationKind;
  onDismiss: () => void;
}) {
  const t = useT();
  const [paused, setPaused] = useState(false);
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => dismiss.current(), HIDE_AFTER_MS);
    return () => clearTimeout(t);
  }, [paused]);

  const content = celebrationContent[kind];
  return (
    <div
      role="status"
      className={styles.message}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span>{t(content.textKey)}</span>{" "}
      <a href={linkUrl(content.linkId)} target="_blank" rel="noopener noreferrer">
        {t(content.linkLabelKey)}
      </a>
      <button type="button" className={styles.dismiss} onClick={onDismiss}>
        {t("common.dismiss")}
      </button>
    </div>
  );
}
