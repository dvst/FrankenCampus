"use client";

import { useId, useState } from "react";
import { FILTER_THRESHOLD } from "./AssociationPicker";
import styles from "./DegreePicker.module.css";

export type DegreeOption = { id: string; name: string };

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
  const [query, setQuery] = useState("");
  const filterId = useId();
  const showFilter = degrees.length > FILTER_THRESHOLD;
  const visible = showFilter ? filterDegrees(degrees, query) : degrees;

  return (
    <fieldset className={styles.fieldset} disabled={disabled}>
      <legend>Degree (choose one)</legend>
      {showFilter && (
        <div className={styles.filter}>
          <label htmlFor={filterId}>Filter by name</label>
          <input
            id={filterId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
      )}
      <div className={styles.grid} role="radiogroup" aria-label="Degree">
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
              <span className={styles.name}>{d.name}</span>
              {checked && <span className={styles.srOnly}>Selected</span>}
            </label>
          );
        })}
      </div>
      {showFilter && visible.length === 0 && (
        <p className={styles.empty} role="status">
          No degrees match “{query.trim()}”.
        </p>
      )}
    </fieldset>
  );
}
