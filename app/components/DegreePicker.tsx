"use client";

import { useId, useState } from "react";
import { FILTER_THRESHOLD } from "./AssociationPicker";
import DegreeChip from "./DegreeChip";
import { useT } from "./I18nProvider";
import styles from "./DegreePicker.module.css";

/** Icon, code and colour are set when the degree has meta (Phase 8, req 1.2). */
export type DegreeOption = {
  id: string;
  name: string;
  icon?: string;
  code?: string;
  color?: string;
};

/** Keeps degrees whose name contains the query (case-insensitive). */
export function filterDegrees<T extends { name: string }>(
  items: readonly T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter((d) => d.name.toLowerCase().includes(q));
}

export default function DegreePicker({
  degrees,
  selected,
  onChange,
  disabled = false,
}: {
  degrees: DegreeOption[];
  selected: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const filterId = useId();
  const showFilter = degrees.length > FILTER_THRESHOLD;
  const visible = showFilter ? filterDegrees(degrees, query) : degrees;

  return (
    <fieldset className={styles.fieldset} disabled={disabled}>
      <legend>{t("degreePicker.legend")}</legend>
      {showFilter && (
        <div className={styles.filter}>
          <label htmlFor={filterId}>{t("degreePicker.filter")}</label>
          <input
            id={filterId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
      )}
      <div className={styles.grid} role="radiogroup" aria-label={t("degreePicker.group")}>
        {visible.map((d) => {
          const checked = selected === d.id;
          return (
            <label
              key={d.id}
              className={`${styles.card} ${checked ? styles.selected : ""}`}
            >
              <input
                type="radio"
                className={styles.input}
                name="degree"
                value={d.id}
                checked={checked}
                aria-checked={checked}
                onChange={() => onChange(d.id)}
              />
              <span className={styles.check} aria-hidden="true">
                {checked ? "✓" : ""}
              </span>
              {d.icon && d.code && d.color && (
                <DegreeChip icon={d.icon} code={d.code} color={d.color} name={d.name} decorative />
              )}
              <span className={styles.name}>{d.name}</span>
              {checked && <span className={styles.srOnly}>{t("common.selected")}</span>}
            </label>
          );
        })}
      </div>
      {showFilter && visible.length === 0 && (
        <p className={styles.empty} role="status">
          {t("degreePicker.noMatch", { query: query.trim() })}
        </p>
      )}
    </fieldset>
  );
}
