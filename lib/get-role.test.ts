import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];

vi.mock("server-only", () => ({}));
// React `cache` only dedupes inside a server request; make it a passthrough.
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: <T,>(fn: T) => fn,
}));
vi.mock("next/server", () => ({
  connection: async () => {
    calls.push("connection");
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    calls.push("createClient");
    return {};
  },
}));
vi.mock("@/lib/role", () => ({
  resolveViewer: async () => ({ role: "visitor", authorOf: [] }),
}));
vi.mock("@/lib/auth-state", () => ({
  resolveSessionKind: async () => "anonymous",
}));

import { getSessionKind, getViewer } from "./get-role";

describe("get-role request-time wait", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("getViewer awaits connection() before createClient()", async () => {
    await getViewer();
    expect(calls).toEqual(["connection", "createClient"]);
  });

  it("getSessionKind awaits connection() before createClient()", async () => {
    await getSessionKind();
    expect(calls).toEqual(["connection", "createClient"]);
  });
});
