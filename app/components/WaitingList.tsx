"use client";

import { useState, type ReactNode } from "react";
import styles from "./WaitingList.module.css";

// "Waiting for your answer" on the association page (Phase 8, requirement
// 12.1). After an answer the server re-renders the page and that creature is
// no longer waiting; the list keeps its box until the visitor leaves, so the
// spoken confirmation and keyboard focus stay where they were. React keeps
// the kept box's state because its key and position do not change.

export type WaitingItem = { id: string; node: ReactNode };

/** Ids shown so far in their first order, then new ones; nodes from the latest list when present. */
export function mergeWaiting(
  kept: readonly WaitingItem[],
  latest: readonly WaitingItem[],
): WaitingItem[] {
  const latestById = new Map(latest.map((item) => [item.id, item]));
  const merged = kept.map((item) => latestById.get(item.id) ?? item);
  const keptIds = new Set(kept.map((item) => item.id));
  return [...merged, ...latest.filter((item) => !keptIds.has(item.id))];
}

export default function WaitingList({ items, empty }: { items: readonly WaitingItem[]; empty: ReactNode }) {
  const [shown, setShown] = useState<WaitingItem[]>(() => [...items]);
  const [seen, setSeen] = useState(items);
  if (seen !== items) {
    setSeen(items);
    setShown(mergeWaiting(shown, items));
  }
  if (shown.length === 0) return <>{empty}</>;
  return (
    <ul className={styles.list}>
      {shown.map((item) => (
        <li key={item.id}>{item.node}</li>
      ))}
    </ul>
  );
}
