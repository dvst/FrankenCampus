import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import { placeholders, type MessageTree } from "./format";

// Phase 8, requirement 5.6: fails when a key exists in one dictionary and not
// in the other, or when a translation drops or invents a {placeholder}.

function leaves(tree: MessageTree, prefix = ""): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const [key, value] of Object.entries(tree)) {
    const path = `${prefix}${key}`;
    if (value !== null && typeof value === "object") {
      for (const [k, v] of leaves(value, `${path}.`)) out.set(k, v);
    } else out.set(path, value);
  }
  return out;
}

const enLeaves = leaves(en);
const esLeaves = leaves(es);

describe("messages/en.json and messages/es.json", () => {
  it("have exactly the same keys", () => {
    const onlyEn = [...enLeaves.keys()].filter((k) => !esLeaves.has(k));
    const onlyEs = [...esLeaves.keys()].filter((k) => !enLeaves.has(k));
    expect({ onlyEn, onlyEs }).toEqual({ onlyEn: [], onlyEs: [] });
  });

  it("hold only non-empty strings", () => {
    for (const [key, value] of [...enLeaves, ...esLeaves]) {
      expect(typeof value === "string" && value.trim() !== "", key).toBe(true);
    }
  });

  it("use the same placeholders for every key", () => {
    const mismatched = [...enLeaves.keys()]
      .filter((k) => esLeaves.has(k))
      .filter(
        (k) =>
          placeholders(String(enLeaves.get(k))).join() !==
          placeholders(String(esLeaves.get(k))).join(),
      );
    expect(mismatched).toEqual([]);
  });
});
