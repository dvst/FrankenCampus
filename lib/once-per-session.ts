// Returns true the first time a key is claimed in this browser session.
// sessionStorage can throw (privacy modes, blocked storage), so every access
// is in try/catch and a module-level set is the fallback.
const memory = new Set<string>();

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export function claimOnce(key: string, storage?: StorageLike | null): boolean {
  const fullKey = `fc:once:${key}`;
  try {
    const store =
      storage === undefined
        ? typeof window === "undefined"
          ? null
          : window.sessionStorage
        : storage;
    if (store) {
      if (store.getItem(fullKey)) return false;
      store.setItem(fullKey, "1");
      return true;
    }
  } catch {
    // fall through to memory
  }
  if (memory.has(fullKey)) return false;
  memory.add(fullKey);
  return true;
}

export function resetOnceMemory(): void {
  memory.clear();
}
