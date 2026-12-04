"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LOCALES, LOCALE_NAMES, LOCALE_SHORT, localeCookie, type Locale } from "@/lib/i18n/config";
import { useLocale, useT } from "./I18nProvider";
import styles from "./LanguageSwitcher.module.css";

// EN / ES segmented control (Phase 8, requirement 5.2). Self-contained so the
// site menu (task 8) can move it. Choosing a language saves it in the
// fc_locale cookie, updates <html lang> and refreshes the current route, so
// the URL stays the same and the server renders the new language.
//
// Two toggle buttons with aria-pressed; each is named in its own language
// (lang attribute) so a screen reader pronounces "Español" correctly.

export default function LanguageSwitcher() {
  const locale = useLocale();
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(locale);

  function choose(next: Locale) {
    if (next === shown) return;
    document.cookie = localeCookie(next, window.location.protocol === "https:");
    document.documentElement.lang = next;
    startTransition(() => {
      setShown(next);
      router.refresh();
    });
  }

  return <LanguageSwitch locale={shown} label={t("language.label")} busy={pending} onChoose={choose} />;
}

/** The control itself, also the static fallback (locale null, disabled). */
export function LanguageSwitch({
  locale,
  label,
  busy = false,
  disabled = false,
  onChoose,
}: {
  locale: Locale | null;
  label: string;
  busy?: boolean;
  disabled?: boolean;
  onChoose?: (locale: Locale) => void;
}) {
  return (
    <div role="group" aria-label={label} aria-busy={busy || undefined} className={styles.group}>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-label={LOCALE_NAMES[l]}
          aria-pressed={locale === null ? undefined : locale === l}
          disabled={disabled}
          className={styles.option}
          onClick={() => onChoose?.(l)}
        >
          {LOCALE_SHORT[l]}
        </button>
      ))}
    </div>
  );
}
