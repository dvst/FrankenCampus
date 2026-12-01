import { describe, expect, it } from "vitest";
import { nextStatus, type AssociationResponse } from "./stitching";

const ids = ["a", "b"];
const acc = (associationId: string): AssociationResponse => ({ associationId, decision: "accepted" });
const dec = (associationId: string): AssociationResponse => ({ associationId, decision: "declined" });

describe("nextStatus", () => {
  it("moves voted to stitching on the first acceptance (4.1)", () => {
    expect(nextStatus("voted", [acc("a")], ids)).toBe("stitching");
  });

  it("moves to alive when every association accepted (4.2)", () => {
    expect(nextStatus("stitching", [acc("a"), acc("b")], ids)).toBe("alive");
    expect(nextStatus("voted", [acc("a")], ["a"])).toBe("alive");
  });

  it("returns to voted when any association declines (4.3)", () => {
    expect(nextStatus("stitching", [acc("a"), dec("b")], ids)).toBe("voted");
    expect(nextStatus("voted", [dec("a")], ids)).toBe("voted");
  });

  it("never changes alive (4.4)", () => {
    expect(nextStatus("alive", [dec("a")], ids)).toBe("alive");
    expect(nextStatus("alive", [], ids)).toBe("alive");
  });

  it("does not change proposed", () => {
    expect(nextStatus("proposed", [acc("a"), acc("b")], ids)).toBe("proposed");
  });

  it("returns to voted when there are no responses", () => {
    expect(nextStatus("stitching", [], ids)).toBe("voted");
    expect(nextStatus("voted", [], ids)).toBe("voted");
  });

  it("ignores responses for unknown associations", () => {
    expect(nextStatus("voted", [acc("x")], ids)).toBe("voted");
    expect(nextStatus("voted", [dec("x")], ids)).toBe("voted");
    expect(nextStatus("voted", [acc("a"), acc("x")], ids)).toBe("stitching");
  });

  it("never reaches alive when the creature has no associations", () => {
    expect(nextStatus("voted", [acc("a")], [])).toBe("voted");
  });
});
