import { beforeEach, describe, expect, it, vi } from "vitest";

// Requirements 1.2 and 2.8: an empty or missing topic, or a selection that is
// not exactly 2 distinct associations, is input_rejected before any attempt is
// recorded and before the model is called.
const callBedrock = vi.hoisted(() => vi.fn());
const inserts = vi.hoisted(() => [] as string[]);

const persona = vi.hoisted(() => ({
  current: { kind: "student", label: "Student", icon: "🎓" } as Record<string, unknown>,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@/lib/get-role", () => ({ getPersona: async () => persona.current }));
vi.mock("@/lib/bedrock", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/bedrock")>()),
  callBedrock,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } }, error: null }) },
  }),
}));
vi.mock("@/lib/supabase/admin", () => {
  // Chainable query that resolves to zero rows and records inserts per table.
  const query = (table: string): unknown => {
    const q: Record<string, unknown> = {
      select: () => q,
      eq: () => q,
      gte: () => q,
      insert: () => {
        inserts.push(table);
        return q;
      },
      single: async () => ({ data: { id: "attempt-1" }, error: null }),
      then: (resolve: (v: unknown) => void) => resolve({ count: 0, error: null }),
    };
    return q;
  };
  return { createAdminClient: () => ({ from: query }) };
});

import { POST } from "./route";

const PAIR = ["ghoul", "fang-finance"];

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/lab", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

async function expectRejected(body: unknown) {
  const res = await post(body);
  const json = await res.json();
  expect(res.status).toBe(400);
  expect(json).toMatchObject({ ok: false, code: "input_rejected", status: "rejected" });
  expect(typeof json.remaining).toBe("number");
  expect(callBedrock).not.toHaveBeenCalled();
  expect(inserts).toEqual([]);
  return json;
}

beforeEach(() => {
  callBedrock.mockReset();
  inserts.length = 0;
  persona.current = { kind: "student", label: "Student", icon: "🎓" };
});

describe("POST /api/lab input rejection", () => {
  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["whitespace only", "  \n\t "],
    ["not a string", 42],
  ])("rejects a %s topic without calling the model", async (_label, topic) => {
    await expectRejected({ associationIds: PAIR, degreeId: "any", topic });
  });

  it.each([
    ["one id", ["ghoul"]],
    ["three ids", [...PAIR, "isa"]],
    ["no ids", []],
    ["a duplicated pair", ["ghoul", "ghoul"]],
  ])("rejects %s without calling the model", async (_label, associationIds) => {
    await expectRejected({ associationIds, degreeId: "any", topic: "derivatives" });
  });
});

describe("POST /api/lab demo fallback", () => {
  it("returns a built demo creature for the requested pair when the model is unavailable", async () => {
    const { LabError } = await import("@/lib/lab-errors");
    callBedrock.mockRejectedValue(new LabError("model_unavailable", "down"));
    const res = await post({
      associationIds: PAIR,
      degreeId: "computer-engineering",
      topic: "graph traversal for beginners",
    });
    const json = await res.json();
    expect(json).toMatchObject({ ok: false, code: "model_unavailable" });
    expect([...json.demo.associationIds].sort()).toEqual([...PAIR].sort());
    expect(json.demo.twist).toBeTruthy();
    expect(json.demo.fromYourIdea).toBeTruthy();
    expect(json.demo.contributions).toHaveLength(2);
    // Demo mode never saves a creature.
    expect(inserts).not.toContain("creatures");
  });
});

// Phase 8, requirement 9.1: a student persona's degree is decided on the
// server; the degree in the request body is ignored for it.
describe("POST /api/lab degree from the persona", () => {
  async function degreeSentToModel(body: Record<string, unknown>) {
    const { LabError } = await import("@/lib/lab-errors");
    callBedrock.mockRejectedValue(new LabError("model_unavailable", "down"));
    const res = await post({ associationIds: PAIR, topic: "contracts for coders", ...body });
    const json = await res.json();
    return { res, json, degree: callBedrock.mock.calls[0]?.[0]?.degree?.name };
  }

  it("uses the student persona's degree, not the one in the body", async () => {
    persona.current = { kind: "student", degreeId: "law", label: "Lucía · LW student", icon: "⚖️" };
    const { degree } = await degreeSentToModel({ degreeId: "computer-engineering" });
    expect(degree).toBe("Law");
  });

  it("accepts a request without a degree for a student persona", async () => {
    persona.current = { kind: "student", degreeId: "law", label: "Lucía · LW student", icon: "⚖️" };
    const { res, degree } = await degreeSentToModel({});
    expect(res.status).not.toBe(400);
    expect(degree).toBe("Law");
  });

  it("keeps the client's degree for a plain student", async () => {
    const { degree } = await degreeSentToModel({ degreeId: "computer-engineering" });
    expect(degree).toBe("Computer Engineering");
  });

  it("still requires a degree from a plain student", async () => {
    const res = await post({ associationIds: PAIR, topic: "contracts for coders" });
    expect(res.status).toBe(400);
    expect(callBedrock).not.toHaveBeenCalled();
  });
});
