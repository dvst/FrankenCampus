"use client";

import { useId, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  INTEREST_GROUPS,
  MAX_QUERY_LENGTH,
  filterAssociations,
  parseInterest,
  type InterestId,
} from "@/lib/association-search";
import { plural } from "@/lib/i18n/format";
import type { Association } from "@/lib/types";
import AssociationGrid from "./AssociationGrid";
import { useT } from "./I18nProvider";
import styles from "./AssociationBrowser.module.css";

// Search box and interest chips on /associations (Phase 8, requirement 11).
// Filtering runs in the browser on an index the server built from the
// English and Spanish texts, so typing sends no request. The query lives in
// the URL (?q=&interest=) through history.replaceState, which the App Router
// picks up without a navigation or a server round trip.
//
// Uses useSearchParams, so the page renders it inside <Suspense>.

type Props = {
  /** Associations in the visitor's language, in display order. */
  associations: readonly Association[];
  /** Normalised search text per association id (buildSearchIndex). */
  index: Readonly<Record<string, string>>;
};

function readParams(params: URLSearchParams | { get(name: string): string | null }) {
  return {
    query: (params.get("q") ?? "").slice(0, MAX_QUERY_LENGTH),
    interest: parseInterest(params.get("interest")),
  };
}

/** Writes q and interest into the URL, keeping any other parameter. */
function writeParams(query: string, interest: InterestId | null): string {
  const params = new URLSearchParams(window.location.search);
  if (query.trim() === "") params.delete("q");
  else params.set("q", query);
  if (interest) params.set("interest", interest);
  else params.delete("interest");
  const search = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
  return search;
}

export default function AssociationBrowser({ associations, index }: Props) {
  const t = useT();
  const inputId = useId();
  const params = useSearchParams();
  const initial = readParams(params);
  const [query, setQuery] = useState(initial.query);
  const [interest, setInterest] = useState<InterestId | null>(initial.interest);
  // The URL this component last wrote or read. A different one comes from
  // outside (a link, back/forward), so the controls follow it.
  const [seen, setSeen] = useState(params.toString());
  const current = params.toString();
  if (current !== seen) {
    setSeen(current);
    const next = readParams(params);
    setQuery(next.query);
    setInterest(next.interest);
  }

  function update(nextQuery: string, nextInterest: InterestId | null) {
    setQuery(nextQuery);
    setInterest(nextInterest);
    setSeen(writeParams(nextQuery, nextInterest));
  }

  const results = filterAssociations(associations, index, query, interest);

  return (
    <>
      <div role="search" className={styles.controls}>
        <label htmlFor={inputId} className={styles.label}>
          {t("associationsPage.searchLabel")}
        </label>
        <input
          id={inputId}
          type="search"
          className={styles.input}
          value={query}
          maxLength={MAX_QUERY_LENGTH}
          autoComplete="off"
          spellCheck={false}
          placeholder={t("associationsPage.searchPlaceholder")}
          onChange={(e) => update(e.target.value, interest)}
        />
        <div role="group" aria-label={t("associationsPage.interestLabel")} className={styles.chips}>
          {INTEREST_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              className={styles.chip}
              aria-pressed={interest === g.id}
              onClick={() => update(query, interest === g.id ? null : g.id)}
            >
              {t(`associationsPage.interests.${g.id}`)}
            </button>
          ))}
        </div>
      </div>
      <p role="status" aria-live="polite" className={styles.count}>
        {plural(t, "associationsPage.results", results.length)}
      </p>
      {results.length > 0 ? (
        <AssociationGrid associations={results} />
      ) : (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>{t("associationsPage.emptyTitle")}</p>
          <p>{t("associationsPage.emptyHint")}</p>
          <button type="button" className="comic-button" onClick={() => update("", null)}>
            {t("associationsPage.clear")}
          </button>
        </div>
      )}
    </>
  );
}
