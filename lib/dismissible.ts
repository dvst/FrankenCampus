// A "seen / dismissed" flag kept in localStorage, for the first-visit demo
// toast (Phase 8, requirement 3.5). Every storage access is inside try/catch:
// with blocked or throwing storage the flag lives in memory for the visit, so
// Dismiss still works, and the toast simply shows again on the next visit.
// No React or DOM types here, so it can be unit tested with a plain object.

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type DismissedFlag = {
  subscribe(listener: () => void): () => void;
  /** True once dismissed (in storage, or in memory for this visit). */
  isDismissed(): boolean;
  dismiss(): void;
};

/** `window.localStorage`, or null on the server or when reading it throws. */
export function browserStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function createDismissedFlag(
  key: string,
  storage: () => StorageLike | null = browserStorage,
): DismissedFlag {
  const listeners = new Set<() => void>();
  let inMemory = false;
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    isDismissed() {
      if (inMemory) return true;
      try {
        return storage()?.getItem(key) === "1";
      } catch {
        return false;
      }
    },
    dismiss() {
      inMemory = true;
      try {
        storage()?.setItem(key, "1");
      } catch {
        // Storage blocked: the memory flag covers this visit.
      }
      listeners.forEach((l) => l());
    },
  };
}
