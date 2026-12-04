import { describe, expect, it } from "vitest";
import { resolveSessionKind, type SessionKindClient } from "./auth-state";

function client(
  result: Awaited<ReturnType<SessionKindClient["auth"]["getClaims"]>>,
): SessionKindClient {
  return { auth: { getClaims: async () => result } };
}

describe("resolveSessionKind", () => {
  it("returns none without claims", async () => {
    expect(await resolveSessionKind(client({ data: null, error: null }))).toBe("none");
  });
  it("returns anonymous for an anonymous session", async () => {
    const c = client({ data: { claims: { sub: "u", is_anonymous: true } }, error: null });
    expect(await resolveSessionKind(c)).toBe("anonymous");
  });
  it("returns user for any other session", async () => {
    const c = client({ data: { claims: { sub: "u", is_anonymous: false } }, error: null });
    expect(await resolveSessionKind(c)).toBe("user");
  });
  it("returns none when the lookup throws", async () => {
    const c: SessionKindClient = {
      auth: {
        getClaims: async () => {
          throw new Error("boom");
        },
      },
    };
    expect(await resolveSessionKind(c)).toBe("none");
  });
});
