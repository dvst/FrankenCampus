"use client";

import { useId, useState, type ReactNode } from "react";
import { MAX_QUERY_LENGTH, queryTerms } from "@/lib/association-search";
import { plural, type MessageKey } from "@/lib/i18n/format";
import type { CreatureStatus } from "@/lib/types";
import { useT } from "./I18nProvider";
import styles from "./AssociationProfile.module.css";

// Creatures tab of the association page (Phase 8, requirement 12.1): search
// box and status chips over cards rendered on the server. Filtering runs in
// the browser on normalised text (title, topic, format in both languages),
// so typing sends no request.

export type CreatureListItem = {
  id: string;
  status: CreatureStatus;
  /** Normalised searchable text (normalizeText). */
  text: string;
  card: ReactNode;
};

const STATUSES: readonly CreatureStatus[] = ["proposed", "voted", "stitching", "alive"];

/** Items matching every word of `query` and `status` (null for any), in order. */
export function filterCreatureItems<T extends Pick<CreatureListItem, "status" | "text">>(
  items: readonly T[],
  query: string,
  status: CreatureStatus | null,
): T[] {
  const terms = queryTerms(query);
  return items.filter(
    (item) =>
      (status === null || item.status === status) && terms.every((term) => item.text.includes(term)),
  );
}

export default function AssociationCreatureList({
  items,
  empty,
}: {
  items: readonly CreatureListItem[];
  /** Shown when the association has no creature at all. */
  empty: ReactNode;
}) {
  const t = useT();
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<CreatureStatus | null>(null);
  if (items.length === 0) return <>{empty}</>;
  const results = filterCreatureItems(items, query, status);

  return (
    <>
      <div role="search" className={styles.controls}>
        <label htmlFor={inputId} className={styles.label}>
          {t("associationPage.creatures.searchLabel")}
        </label>
        <input
          id={inputId}
          type="search"
          className={styles.input}
          value={query}
          maxLength={MAX_QUERY_LENGTH}
          autoComplete="off"
          spellCheck={false}
          placeholder={t("associationPage.creatures.searchPlaceholder")}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div role="group" aria-label={t("associationPage.creatures.statusLabel")} className={styles.chips}>
          <button
            type="button"
            className={styles.chip}
            aria-pressed={status === null}
            onClick={() => setStatus(null)}
          >
            {t("associationPage.creatures.all")}
          </button>
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              className={styles.chip}
              aria-pressed={status === s}
              onClick={() => setStatus(status === s ? null : s)}
            >
              {t(`status.${s}.label` as MessageKey)}
            </button>
          ))}
        </div>
      </div>
      <p role="status" aria-live="polite" className={styles.count}>
        {plural(t, "associationPage.creatures.results", results.length)}
      </p>
      {results.length > 0 ? (
        <ul className={styles.cards}>
          {results.map((item) => (
            <li key={item.id}>{item.card}</li>
          ))}
        </ul>
      ) : (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>{t("associationPage.creatures.emptyTitle")}</p>
          <button
            type="button"
            className="comic-button"
            onClick={() => {
              setQuery("");
              setStatus(null);
            }}
          >
            {t("associationPage.creatures.clear")}
          </button>
        </div>
      )}
    </>
  );
}
