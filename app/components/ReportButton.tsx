"use client";

import { useRef, useState } from "react";
import { ensureSession } from "@/lib/supabase/ensure-session";
import { isLocalizedBody } from "@/lib/i18n/format";
import { useT } from "./I18nProvider";
import styles from "./ReportButton.module.css";

interface ReportButtonProps {
  creatureId: string;
  initialReported: boolean;
}

export default function ReportButton({
  creatureId,
  initialReported,
}: ReportButtonProps) {
  const t = useT();
  const [reported, setReported] = useState(initialReported);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  async function onClick() {
    if (busy.current || reported) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      // Reporting needs a user; the anonymous session is created lazily.
      await ensureSession();
      const res = await fetch(
        `/api/creatures/${encodeURIComponent(creatureId)}/report`,
        { method: "POST" },
      );
      if (res.ok) {
        // A duplicate also counts: the user has reported it.
        setReported(true);
      } else {
        const body: unknown = await res.json().catch(() => null);
        setError(
          isLocalizedBody(body) ? t(body.messageKey, body.messageVars) : t("errors.report.failed"),
        );
      }
    } catch {
      setError(t("errors.report.failed"));
    }
    busy.current = false;
    setPending(false);
  }

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={styles.button}
        onClick={onClick}
        disabled={pending || reported}
      >
        <span aria-hidden="true">⚑</span> {reported ? t("creature.reported") : t("creature.report")}
      </button>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
