"use client";

import { useState, type ReactNode } from "react";
import {
  AUTHOR_FILTERS,
  DEFAULT_AUTHOR_FILTER,
  countByStatus,
  filterByStatus,
  type AuthorFilter,
} from "../../lib/author-filter";
import type { CreatureStatus } from "../../lib/types";
import StateMessage from "./StateMessage";
import styles from "./AuthorGrid.module.css";

export type AuthorGridItem = {
  id: string;
  status: CreatureStatus;
  /** True when one of the author's associations still has to answer. */
  toAnswer?: boolean;
  /** Server-rendered card content. */
  node: ReactNode;
};

/**
 * Status filter chips above a responsive grid of narrow cards (Phase 7, req
 * 6.2). Cards are rendered on the server; only the filter is client.
 */
export default function AuthorGrid({ items }: { items: AuthorGridItem[] }) {
  const [filter, setFilter] = useState<AuthorFilter>(DEFAULT_AUTHOR_FILTER);
  const counts = countByStatus(items);
  const visible = filterByStatus(items, filter);

  return (
    <>
      <div role="group" aria-label="Filter by status" className={styles.chips}>
        {AUTHOR_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={styles.chip}
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label} <span className={styles.count}>{counts[f.id]}</span>
          </button>
        ))}
      </div>
      <p role="status" className={styles.live}>
        {visible.length} {visible.length === 1 ? "creature" : "creatures"} shown
      </p>
      {visible.length === 0 ? (
        <StateMessage icon="🕸️" title="No creatures with this status">
          <p>Pick another status chip to see more creatures.</p>
        </StateMessage>
      ) : (
        <ul className={styles.grid}>
          {visible.map((i) => (
            <li key={i.id} id={`creature-${i.id}`} className={styles.item}>
              {i.node}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
