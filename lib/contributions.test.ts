import { describe, expect, it } from "vitest";
import { parseContributions } from "./contributions";

describe("parseContributions (legacy fallback)", () => {
  it("returns an empty list for null or non-array values", () => {
    expect(parseContributions(null)).toEqual([]);
    expect(parseContributions({ a: 1 })).toEqual([]);
  });

  it("keeps valid entries and drops malformed ones", () => {
    expect(
      parseContributions([
        { associationId: "ghoul", role: "Runs the workshop" },
        { associationId: "isa" },
        { associationId: "i2crypt", role: "  " },
        "x",
      ]),
    ).toEqual([{ associationId: "ghoul", role: "Runs the workshop" }]);
  });
});
