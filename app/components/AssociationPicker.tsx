"use client";

import { useId, useState } from "react";
import type { Association } from "@/lib/types";
import AssociationBadge from "./AssociationBadge";
import AssociationInfo from "./AssociationInfo";
import styles from "./AssociationPicker.module.css";

/** The filter box appears only above this many items (requirement 3.6). */
export const FILTER_THRESHOLD = 8;

export const FULL_TOOLTIP = "You can combine only 2 associations: deselect one first.";

/** Toggles an id, never growing the selection past `max`. */
export function toggleSelection(
  selected: readonly string[],
  id: string,
  max: number,
): string[] {
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  return selected.length >= max ? [...selected] : [...selected, id];
}

/** Keeps items whose name or category contains the query (case-insensitive). */
export function filterAssociations<T extends { name: string; category: string }>(
  items: readonly T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter(
    (a) => a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q),
  );
}

export default function AssociationPicker({
  associations,
  selected,
  onChange,
  max = 2,
  disabled = false,
}: {
  associations: Association[];
  selected: string[];
  onChange: (next: string[]) => void;
  max?: number;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const filterId = useId();
  const showFilter = associations.length > FILTER_THRESHOLD;
  const visible = showFilter ? filterAssociations(associations, query) : associations;
  const full = selected.length >= max;

  return (
    <fieldset className={styles.fieldset} disabled={disabled}>
      <legend>Associations (choose exactly {max})</legend>
      {showFilter && (
        <div className={styles.filter}>
          <label htmlFor={filterId}>Filter by name or category</label>
          <input
            id={filterId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
      )}
      <div className={styles.grid}>
        {visible.map((a) => {
          const checked = selected.includes(a.id);
          const locked = !checked && full;
          return (
            <div key={a.id} className={styles.cell}>
            <label
              className={`${styles.card} ${checked ? styles.selected : ""} ${
                locked ? styles.locked : ""
              }`}
              title={locked ? FULL_TOOLTIP : undefined}
            >
              <input
                type="checkbox"
                className={styles.input}
                name="associations"
                value={a.id}
                checked={checked}
                aria-checked={checked}
                disabled={locked}
                onChange={() => onChange(toggleSelection(selected, a.id, max))}
              />
              <span className={styles.check} aria-hidden="true">
                {checked ? "✓" : ""}
              </span>
              <AssociationBadge association={a} size="md" />
              <span className={styles.name}>{a.name}</span>
              <span className={styles.tagline}>{a.tagline}</span>
              {checked && <span className={styles.srOnly}>Selected</span>}
            </label>
            <AssociationInfo association={a} />
            </div>
          );
        })}
      </div>
      {showFilter && visible.length === 0 && (
        <p className={styles.empty} role="status">
          No associations match “{query.trim()}”.
        </p>
      )}
      <p className={styles.hint} role="status">
        {selected.length} of {max} selected
        {full
          ? `. You can combine only ${max} associations: deselect one to pick another.`
          : selected.length > 0
            ? `. Choose ${max - selected.length} more.`
            : ""}
      </p>
    </fieldset>
  );
}
