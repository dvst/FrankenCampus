import { describe, expect, it } from "vitest";
import { statusForVotes } from "./status";

describe("statusForVotes", () => {
  it("keeps proposed below the threshold", () => {
    expect(statusForVotes(4, 5, "proposed")).toBe("proposed");
  });

  it("promotes proposed to voted exactly at the threshold", () => {
    expect(statusForVotes(5, 5, "proposed")).toBe("voted");
  });

  it("promotes proposed to voted above the threshold", () => {
    expect(statusForVotes(9, 5, "proposed")).toBe("voted");
  });

  it("keeps voted at and above the threshold", () => {
    expect(statusForVotes(5, 5, "voted")).toBe("voted");
    expect(statusForVotes(6, 5, "voted")).toBe("voted");
  });

  it("demotes voted to proposed just below the threshold", () => {
    expect(statusForVotes(4, 5, "voted")).toBe("proposed");
    expect(statusForVotes(0, 5, "voted")).toBe("proposed");
  });

  it.each(["stitching", "alive"] as const)(
    "never changes %s whatever the vote count",
    (status) => {
      for (const count of [0, 4, 5, 6, 100]) {
        expect(statusForVotes(count, 5, status)).toBe(status);
      }
    },
  );
});
