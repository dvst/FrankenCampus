import { describe, expect, it, vi } from "vitest";
import { createDismissedFlag, type StorageLike } from "./dismissible";

// Phase 8, requirement 3.5: the first-visit toast remembers its dismissal in
// localStorage, and keeps working when storage is blocked.
function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

const throwing: StorageLike = {
  getItem() {
    throw new Error("blocked");
  },
  setItem() {
    throw new Error("blocked");
  },
};

describe("createDismissedFlag", () => {
  it("is not dismissed at first, and stays dismissed in storage after dismiss()", () => {
    const storage = memoryStorage();
    const flag = createDismissedFlag("k", () => storage);
    expect(flag.isDismissed()).toBe(false);
    flag.dismiss();
    expect(flag.isDismissed()).toBe(true);
    expect(storage.data.get("k")).toBe("1");
    // A new page load reads it back from storage.
    expect(createDismissedFlag("k", () => storage).isDismissed()).toBe(true);
  });

  it("notifies subscribers, and stops after unsubscribe", () => {
    const flag = createDismissedFlag("k", () => memoryStorage());
    const listener = vi.fn();
    const unsubscribe = flag.subscribe(listener);
    flag.dismiss();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    flag.dismiss();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("does not throw with blocked storage and still hides for this visit", () => {
    const flag = createDismissedFlag("k", () => throwing);
    expect(flag.isDismissed()).toBe(false);
    expect(() => flag.dismiss()).not.toThrow();
    expect(flag.isDismissed()).toBe(true);
  });

  it("works with no storage at all (server)", () => {
    const flag = createDismissedFlag("k", () => null);
    expect(flag.isDismissed()).toBe(false);
    flag.dismiss();
    expect(flag.isDismissed()).toBe(true);
  });
});
