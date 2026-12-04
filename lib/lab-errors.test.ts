import { describe, expect, it } from "vitest";
import {
  LAB_ERROR_CODES,
  LabError,
  codeForFailedAttempts,
  fallsBackToDemo,
  isLabError,
  isLabErrorCode,
  labErrorBody,
  type AttemptFailure,
} from "./lab-errors";

// Requirement 6.5 (typed errors) and 6.6 (demo fallback codes).

describe("lab error codes", () => {
  it("are exactly the five typed codes", () => {
    expect([...LAB_ERROR_CODES].sort()).toEqual(
      ["input_rejected", "invalid_output", "limit_reached", "model_unavailable", "rate_limited"],
    );
    for (const code of LAB_ERROR_CODES) expect(isLabErrorCode(code)).toBe(true);
    expect(isLabErrorCode("server-error")).toBe(false);
    expect(isLabErrorCode(undefined)).toBe(false);
  });

  it("fall back to demo mode only when the model can't answer or the limit is reached", () => {
    expect(LAB_ERROR_CODES.filter(fallsBackToDemo).sort()).toEqual(
      ["limit_reached", "model_unavailable", "rate_limited"],
    );
  });

  it("build an { ok: false, code } body", () => {
    expect(
      labErrorBody("limit_reached", { messageKey: "lab.limitDetail", messageVars: { resetAt: "x" } }),
    ).toEqual({
      ok: false,
      code: "limit_reached",
      error: "limit_reached",
      messageKey: "lab.limitDetail",
      messageVars: { resetAt: "x" },
    });
    expect(labErrorBody("invalid_output", { messageKey: "lab.server.retry" })).not.toHaveProperty(
      "messageVars",
    );
  });

  it("LabError carries its code", () => {
    const e = new LabError("rate_limited", "log only");
    expect(isLabError(e)).toBe(true);
    expect(e.code).toBe("rate_limited");
    expect(isLabError(new Error("x"))).toBe(false);
  });
});

describe("codeForFailedAttempts", () => {
  const kinds: AttemptFailure[] = ["throttled", "timeout", "invalid_json", "error"];

  it("maps every three-attempt sequence (all 64) to one code", () => {
    for (const a of kinds) {
      for (const b of kinds) {
        for (const c of kinds) {
          const outcomes = [a, b, c];
          const expected = outcomes.every((o) => o === "invalid_json")
            ? "invalid_output"
            : outcomes.every((o) => o === "throttled")
              ? "rate_limited"
              : "model_unavailable";
          expect(codeForFailedAttempts(outcomes)).toBe(expected);
        }
      }
    }
  });

  it("is model_unavailable for an empty list", () => {
    expect(codeForFailedAttempts([])).toBe("model_unavailable");
  });
});
