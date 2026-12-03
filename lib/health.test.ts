import { describe, expect, it } from "vitest";
import { HEALTH_CHECKS, summarizeHealth } from "./health";

describe("summarizeHealth", () => {
  it("checks two different sources", () => {
    expect(new Set(HEALTH_CHECKS).size).toBe(2);
  });

  it("returns 200 and ok:true only when both reads pass", () => {
    const { status, body } = summarizeHealth(
      { creatures: true, creature_vote_totals: true },
      12.6,
    );
    expect(status).toBe(200);
    expect(body).toEqual({
      ok: true,
      status: "ok",
      checks: { creatures: "ok", creature_vote_totals: "ok" },
      ms: 13,
    });
  });

  it.each([
    [{ creatures: false, creature_vote_totals: true }, ["creatures"]],
    [{ creatures: true, creature_vote_totals: false }, ["creature_vote_totals"]],
    [
      { creatures: false, creature_vote_totals: false },
      ["creatures", "creature_vote_totals"],
    ],
  ])("returns 503 and lists the failed reads (%o)", (outcomes, failed) => {
    const { status, body } = summarizeHealth(outcomes, 5);
    expect(status).toBe(503);
    expect(body.ok).toBe(false);
    expect(body.status).toBe("error");
    if (!body.ok) expect(body.failed).toEqual(failed);
  });

  it("never includes error text in the body", () => {
    const { body } = summarizeHealth(
      { creatures: false, creature_vote_totals: false },
      1,
    );
    expect(Object.keys(body).sort()).toEqual(
      ["checks", "failed", "ms", "ok", "status"].sort(),
    );
  });
});
