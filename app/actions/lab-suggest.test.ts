import { beforeEach, describe, expect, it, vi } from "vitest";

// Phase 8, requirement 9.3, 9.4, 9.7, 9.9: one press of Suggest uses one lab
// attempt and one suggestions call. Invalid output is retried inside that
// same attempt (main, retry, fallback); when the model is unavailable the
// demo vault answers. The real lib/bedrock.ts sequence runs; only the AWS SDK
// client and Supabase are replaced.

const send = vi.hoisted(() => vi.fn());
const db = vi.hoisted(() => ({
  ops: [] as string[],
  count: 0,
  suggestionsTableMissing: false,
  stored: [] as Record<string, unknown>[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@aws-sdk/client-bedrock-runtime", () => ({
  BedrockRuntimeClient: class {
    send(command: { input: unknown }) {
      return send(command.input);
    }
  },
  ConverseCommand: class {
    constructor(public input: unknown) {}
  },
}));
// The active language comes from the request on the server (cookie, then
// Accept-Language), never from the action input.
const request = vi.hoisted(() => ({ locale: "en" as "en" | "es" }));
vi.mock("@/lib/i18n/server", () => ({ getLocale: async () => request.locale }));
vi.mock("@/lib/get-role", () => ({
  getPersona: async () => ({ kind: "student", degreeId: "law", label: "Student", icon: "🎓" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } }, error: null }) },
  }),
}));
vi.mock("@/lib/supabase/admin", () => {
  // Chainable query: records "<table>.<op>" and resolves like PostgREST.
  const query = (table: string): unknown => {
    let op = "select";
    const q: Record<string, unknown> = {
      select: () => q,
      eq: () => q,
      gte: () => q,
      limit: () => q,
      insert: (row: Record<string, unknown>) => {
        op = "insert";
        db.ops.push(`${table}.insert`);
        if (table === "lab_suggestions") db.stored.push(row);
        return q;
      },
      update: () => {
        op = "update";
        db.ops.push(`${table}.update`);
        return q;
      },
      delete: () => {
        op = "delete";
        db.ops.push(`${table}.delete`);
        return q;
      },
      single: async () =>
        table === "lab_suggestions"
          ? { data: { id: "set-1", expires_at: "2026-12-01T10:00:00+00:00" }, error: null }
          : { data: { id: "attempt-1" }, error: null },
      then: (resolve: (v: unknown) => void) => {
        if (table === "lab_suggestions" && op === "select" && db.suggestionsTableMissing) {
          return resolve({
            data: null,
            error: { code: "PGRST205", message: "Could not find the table 'public.lab_suggestions' in the schema cache" },
          });
        }
        // After the attempt insert the re-check sees our own row too.
        if (table !== "lab_attempts") return resolve({ data: [], count: 0, error: null });
        const inserted = db.ops.includes("lab_attempts.insert") ? 1 : 0;
        return resolve({ data: [], count: db.count + inserted, error: null });
      },
    };
    return q;
  };
  return { createAdminClient: () => ({ from: query }) };
});

import { getAssociations } from "@/lib/static-data";
import { suggestAction } from "./lab-suggest";

const IDS = getAssociations({ matchableOnly: true }).map((a) => a.id);

function suggestion(a: string, b: string) {
  return {
    associationIds: [a, b],
    topic: "Contracts as code, explained to engineers",
    title: `Clause Forge ${a}`,
    format: "workshop",
    summary: "Teams turn a short contract into a checklist and defend it.",
    twist: "One side writes the clause, the other tries to break it.",
    fromYourIdea: "Your interest in contracts.",
    contributions: [
      { associationId: a, role: "Brings the method." },
      { associationId: b, role: "Brings the cases." },
    ],
  };
}

const VALID_TEXT = JSON.stringify({
  rejected: false,
  reason: null,
  suggestions: [suggestion(IDS[0], IDS[1]), suggestion(IDS[2], IDS[3]), suggestion(IDS[4], IDS[5])],
});
// Breaks the pair rule: the second pair repeats the first in reverse order.
const DUPLICATE_PAIR_TEXT = JSON.stringify({
  rejected: false,
  reason: null,
  suggestions: [suggestion(IDS[0], IDS[1]), suggestion(IDS[1], IDS[0]), suggestion(IDS[4], IDS[5])],
});

function modelAnswer(text: string) {
  return { output: { message: { content: [{ text }] } } };
}

const IDEA = "learn how smart contracts and law meet";

beforeEach(() => {
  send.mockReset();
  db.ops.length = 0;
  db.stored.length = 0;
  db.count = 0;
  db.suggestionsTableMissing = false;
  request.locale = "en";
  process.env.AWS_ACCESS_KEY_ID = "test-key";
  process.env.AWS_SECRET_ACCESS_KEY = "test-secret";
});

function attemptInserts() {
  return db.ops.filter((o) => o === "lab_attempts.insert").length;
}

describe("suggestAction", () => {
  it("returns 3 stored suggestions from one model call", async () => {
    send.mockResolvedValueOnce(modelAnswer(VALID_TEXT));
    const res = await suggestAction({ idea: IDEA });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.suggestions).toHaveLength(3);
    expect(res.source).toBe("model");
    expect(res.suggestionSetId).toBe("set-1");
    expect(res.locale).toBe("en");
    expect(res.remaining).toBe(9);
    expect(send).toHaveBeenCalledTimes(1);
    // max_tokens 1600 and temperature 0.7 for this call only.
    expect(send.mock.calls[0][0]).toMatchObject({
      inferenceConfig: { maxTokens: 1600, temperature: 0.7 },
    });
    expect(attemptInserts()).toBe(1);
    expect(db.stored).toHaveLength(1);
    expect(db.stored[0]).toMatchObject({ user_id: "user-1", locale: "en", degree_id: "law", idea: IDEA });
  });

  it("retries invalid output inside the same attempt", async () => {
    send
      .mockResolvedValueOnce(modelAnswer(DUPLICATE_PAIR_TEXT))
      .mockResolvedValueOnce(modelAnswer(VALID_TEXT));
    request.locale = "es";
    const res = await suggestAction({ idea: IDEA });
    expect(res.ok).toBe(true);
    expect(send).toHaveBeenCalledTimes(2);
    // One press of Suggest = one attempt, however many model calls it took.
    expect(attemptInserts()).toBe(1);
    expect(res.ok && res.locale).toBe("es");
  });

  it("ignores a locale sent by the client", async () => {
    send.mockResolvedValueOnce(modelAnswer(VALID_TEXT));
    const res = await suggestAction({ idea: IDEA, locale: "es" });
    expect(res.ok && res.locale).toBe("en");
  });

  it("falls back to the demo vault when the model is unavailable", async () => {
    send.mockRejectedValue(Object.assign(new Error("down"), { name: "ServiceUnavailableException" }));
    const res = await suggestAction({ idea: IDEA });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.source).toBe("demo");
    expect(res.suggestions).toHaveLength(3);
    expect(new Set(res.suggestions.map((s) => [...s.associationIds].sort().join("+"))).size).toBe(3);
    expect(send).toHaveBeenCalledTimes(3); // main, retry, fallback
    expect(attemptInserts()).toBe(1);
  });

  // Phase 8 (req 9.8): Spanish prompt data and a Spanish demo vault.
  it("sends Spanish association and degree data and falls back to Spanish demo suggestions", async () => {
    request.locale = "es";
    send.mockRejectedValue(Object.assign(new Error("down"), { name: "ServiceUnavailableException" }));
    const res = await suggestAction({ idea: IDEA });
    const input = send.mock.calls[0][0] as { system: { text: string }[]; messages: { content: { text: string }[] }[] };
    expect(input.system[0].text).toContain("in Spanish");
    const user = input.messages[0].content[0].text;
    expect(user).toMatch(/Degree: (Derecho|Ingeniería|Administración)/);
    expect(user).toContain("Brings: Herramientas abiertas");
    expect(res.ok && res.source).toBe("demo");
    if (!res.ok) return;
    for (const s of res.suggestions) expect(s.fromYourIdea).toMatch(/^Mantuvimos/);
  });

  it("uses no attempt and calls no model when the table is missing", async () => {
    db.suggestionsTableMissing = true;
    const res = await suggestAction({ idea: IDEA });
    expect(res).toMatchObject({ ok: false, code: "not_available", remaining: 10 });
    expect(send).not.toHaveBeenCalled();
    expect(attemptInserts()).toBe(0);
  });

  it("refuses at the daily limit without calling the model", async () => {
    db.count = 10;
    const res = await suggestAction({ idea: IDEA });
    expect(res).toMatchObject({ ok: false, code: "limit_reached", remaining: 0 });
    expect(send).not.toHaveBeenCalled();
    expect(attemptInserts()).toBe(0);
  });

  it("rejects blocked words before any attempt", async () => {
    const res = await suggestAction({ idea: "a shit idea" });
    expect(res).toMatchObject({ ok: false, code: "input_rejected" });
    expect(send).not.toHaveBeenCalled();
    expect(attemptInserts()).toBe(0);
    expect(db.ops).toContain("lab_rejections.insert");
  });

  it("reports a model refusal as input_rejected and stores nothing", async () => {
    send.mockResolvedValueOnce(modelAnswer(JSON.stringify({ rejected: true, reason: "no", suggestions: [] })));
    const res = await suggestAction({ idea: IDEA });
    expect(res).toMatchObject({ ok: false, code: "input_rejected", remaining: 9 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(db.stored).toHaveLength(0);
  });
});
