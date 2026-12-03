import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatServerTiming,
  supabaseLabel,
  timed,
  withServerTiming,
} from "./timing";

const BASE = "https://example.supabase.co";

afterEach(() => {
  vi.restoreAllMocks();
});

function timingLogs(spy: ReturnType<typeof vi.spyOn>) {
  return spy.mock.calls.map((c: unknown[]) => JSON.parse(String(c[0])));
}

describe("supabaseLabel", () => {
  it("labels table reads and writes without the query string", () => {
    expect(supabaseLabel(`${BASE}/rest/v1/creatures?select=id&id=eq.secret`)).toBe(
      "db.creatures.get",
    );
    expect(supabaseLabel(`${BASE}/rest/v1/votes`, "POST")).toBe("db.votes.post");
  });

  it("labels rpc and auth calls", () => {
    expect(supabaseLabel(`${BASE}/rest/v1/rpc/author_panel_states`, "POST")).toBe(
      "rpc.author_panel_states",
    );
    expect(supabaseLabel(`${BASE}/auth/v1/user`)).toBe("auth.user");
  });

  it("does not throw on a bad URL", () => {
    expect(supabaseLabel("not a url")).toBe("supabase.unknown");
  });
});

describe("formatServerTiming", () => {
  it("formats entries and the total as header tokens", () => {
    expect(
      formatServerTiming(
        [
          { label: "db.creatures.get", ms: 12.34 },
          { label: "bad label", ms: 3 },
        ],
        20.06,
      ),
    ).toBe("db.creatures.get;dur=12.3, bad_label;dur=3, total;dur=20.1");
  });

  it("returns an empty string with nothing to report", () => {
    expect(formatServerTiming([])).toBe("");
  });
});

describe("timed", () => {
  it("logs label and ms as JSON and returns the result", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await expect(timed("db.x.get", async () => 42)).resolves.toBe(42);
    const [entry] = timingLogs(log);
    expect(entry).toMatchObject({ event: "timing", label: "db.x.get" });
    expect(typeof entry.ms).toBe("number");
    expect(entry.error).toBeUndefined();
  });

  it("logs and rethrows when the call fails", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await expect(
      timed("db.x.get", async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(timingLogs(log)[0]).toMatchObject({ label: "db.x.get", error: true });
  });
});

describe("withServerTiming", () => {
  it("adds every timed entry and the total to the Server-Timing header", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const handler = withServerTiming(async (n: number) => {
      await Promise.all([timed("db.a.get", async () => n), timed("db.b.get", async () => n)]);
      return Response.json({ n });
    });
    const res = await handler(1);
    const header = res.headers.get("Server-Timing") ?? "";
    expect(header).toMatch(/db\.a\.get;dur=[\d.]+/);
    expect(header).toMatch(/db\.b\.get;dur=[\d.]+/);
    expect(header).toMatch(/total;dur=[\d.]+$/);
    await expect(res.json()).resolves.toEqual({ n: 1 });
  });

  it("keeps entries of concurrent requests apart", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const handler = withServerTiming(async (label: string) => {
      await timed(label, async () => null);
      return new Response("ok");
    });
    const [a, b] = await Promise.all([handler("db.one.get"), handler("db.two.get")]);
    expect(a.headers.get("Server-Timing")).not.toContain("db.two.get");
    expect(b.headers.get("Server-Timing")).not.toContain("db.one.get");
  });

  it("works with responses whose headers are immutable", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const handler = withServerTiming(async () => Response.redirect(`${BASE}/`, 307));
    const res = await handler();
    expect(res.status).toBe(307);
    expect(res.headers.get("Location")).toBe(`${BASE}/`);
    expect(res.headers.get("Server-Timing")).toMatch(/^total;dur=/);
  });
});
