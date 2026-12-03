import { describe, expect, it } from "vitest";
import { createSessionEnsurer, type SessionClient } from "./session";

// In-memory stand-in for Supabase auth: one stored session, counted sign-ins.
function fakeAuth(opts: {
  existing?: string | null;
  fail?: "error" | "throw";
}) {
  let session = opts.existing ? { user: { id: opts.existing } } : null;
  let signIns = 0;
  let failing = opts.fail;
  const client: SessionClient = {
    auth: {
      getSession: async () => ({ data: { session } }),
      signInAnonymously: async () => {
        signIns += 1;
        await new Promise((r) => setTimeout(r, 5));
        if (failing === "throw") throw new Error("network down");
        if (failing === "error") {
          return { data: { session: null }, error: { message: "disabled" } };
        }
        session = { user: { id: `anon-${signIns}` } };
        return { data: { session }, error: null };
      },
    },
  };
  return {
    client,
    signIns: () => signIns,
    recover: () => {
      failing = undefined;
    },
  };
}

describe("ensureSession", () => {
  it("reuses an existing (author) session and never signs in anonymously", async () => {
    const auth = fakeAuth({ existing: "author-1" });
    const { ensureSession } = createSessionEnsurer(() => auth.client);
    expect(await ensureSession()).toEqual({ ok: true, userId: "author-1" });
    expect(auth.signIns()).toBe(0);
  });

  it("signs in anonymously when there is no session", async () => {
    const auth = fakeAuth({});
    const { ensureSession } = createSessionEnsurer(() => auth.client);
    expect(await ensureSession()).toEqual({ ok: true, userId: "anon-1" });
    // A later call reuses the stored session.
    expect(await ensureSession()).toEqual({ ok: true, userId: "anon-1" });
    expect(auth.signIns()).toBe(1);
  });

  it("shares one sign-in between concurrent callers", async () => {
    const auth = fakeAuth({});
    const { ensureSession } = createSessionEnsurer(() => auth.client);
    const results = await Promise.all([ensureSession(), ensureSession(), ensureSession()]);
    expect(results.every((r) => r.ok && r.userId === "anon-1")).toBe(true);
    expect(auth.signIns()).toBe(1);
  });

  it("returns a typed failure on a sign-in error, and can retry later", async () => {
    const auth = fakeAuth({ fail: "error" });
    const { ensureSession } = createSessionEnsurer(() => auth.client);
    expect(await ensureSession()).toEqual({ ok: false, code: "session_unavailable" });
    auth.recover();
    expect(await ensureSession()).toEqual({ ok: true, userId: "anon-2" });
  });

  it("returns a typed failure instead of throwing", async () => {
    const auth = fakeAuth({ fail: "throw" });
    const { ensureSession } = createSessionEnsurer(() => auth.client);
    await expect(ensureSession()).resolves.toEqual({
      ok: false,
      code: "session_unavailable",
    });
  });
});

describe("settled", () => {
  it("resolves immediately when nothing is in flight", async () => {
    const auth = fakeAuth({});
    const { settled } = createSessionEnsurer(() => auth.client);
    await expect(settled()).resolves.toBeUndefined();
    expect(auth.signIns()).toBe(0);
  });

  it("waits for an in-flight sign-in to finish", async () => {
    const auth = fakeAuth({});
    const { ensureSession, settled } = createSessionEnsurer(() => auth.client);
    let done = false;
    void ensureSession().then(() => {
      done = true;
    });
    await settled();
    expect(done).toBe(true);
  });
});
