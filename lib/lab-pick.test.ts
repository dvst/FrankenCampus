import { describe, expect, it } from "vitest";
import { buildDemoSuggestions } from "./demo-suggestions";
import {
  checkPickable,
  demoFromSuggestion,
  parsePickInput,
  type SuggestionSetRow,
} from "./lab-pick";
import { SUGGESTION_PAYLOAD_VERSION } from "./lab-suggestions";
import { getAssociations } from "./static-data";

// Phase 8, requirement 9.5, 9.10: which picks are allowed, before anything
// is written.

const SET_ID = "8f14e45f-ceea-4e7a-9d3b-2f1c6a0b7e11";
const NOW = new Date("2026-11-20T10:00:00Z");
const MATCHABLE = getAssociations({ matchableOnly: true }).map((a) => a.id);
const SUGGESTIONS = buildDemoSuggestions({
  idea: "robots that help in court",
  degreeId: "law",
});

function row(overrides: Partial<SuggestionSetRow> = {}): SuggestionSetRow {
  return {
    id: SET_ID,
    user_id: "user-1",
    locale: "en",
    degree_id: "law",
    payload: { version: SUGGESTION_PAYLOAD_VERSION, source: "model", suggestions: SUGGESTIONS },
    expires_at: "2026-11-20T10:30:00Z",
    used_at: null,
    ...overrides,
  };
}

const opts = (index = 0, userId = "user-1") => ({ userId, index, now: NOW, matchableIds: MATCHABLE });

describe("parsePickInput", () => {
  it("accepts a uuid and an index 0..2", () => {
    for (const index of [0, 1, 2]) {
      expect(parsePickInput({ suggestionSetId: SET_ID, index })).toEqual({
        ok: true,
        suggestionSetId: SET_ID,
        index,
      });
    }
  });

  it.each([
    ["index 3", { suggestionSetId: SET_ID, index: 3 }],
    ["index -1", { suggestionSetId: SET_ID, index: -1 }],
    ["fractional index", { suggestionSetId: SET_ID, index: 1.5 }],
    ["string index", { suggestionSetId: SET_ID, index: "1" }],
    ["not a uuid", { suggestionSetId: "set-1", index: 0 }],
    ["missing id", { index: 0 }],
    ["not an object", null],
  ])("rejects %s", (_label, input) => {
    expect(parsePickInput(input)).toMatchObject({ ok: false, code: "invalid_input" });
  });
});

describe("checkPickable", () => {
  it("returns the picked suggestion, its degree and source", () => {
    const res = checkPickable(row(), opts(1));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.pickable.suggestion).toEqual(SUGGESTIONS[1]);
    expect(res.pickable).toMatchObject({ degreeId: "law", source: "model", locale: "en" });
  });

  it("refuses a missing set, someone else's set, a used set and an expired set", () => {
    expect(checkPickable(null, opts())).toMatchObject({ code: "not_found" });
    expect(checkPickable(row(), opts(0, "user-2"))).toMatchObject({ code: "not_owner" });
    expect(checkPickable(row({ used_at: "2026-11-20T09:50:00Z" }), opts())).toMatchObject({
      code: "already_used",
    });
    expect(checkPickable(row({ expires_at: NOW.toISOString() }), opts())).toMatchObject({
      code: "expired",
    });
  });

  it("refuses a payload that no longer passes the guardrails", () => {
    const withSuggestion = (s: unknown) =>
      row({
        payload: {
          version: SUGGESTION_PAYLOAD_VERSION,
          source: "model",
          suggestions: [s, SUGGESTIONS[1], SUGGESTIONS[2]],
        },
      });
    const [first] = SUGGESTIONS;
    const cases: SuggestionSetRow[] = [
      row({ payload: { version: 99, source: "model", suggestions: SUGGESTIONS } }),
      row({ payload: { version: SUGGESTION_PAYLOAD_VERSION, source: "other", suggestions: SUGGESTIONS } }),
      row({ payload: { version: SUGGESTION_PAYLOAD_VERSION, source: "model", suggestions: SUGGESTIONS.slice(0, 2) } }),
      row({ degree_id: null }),
      withSuggestion({ ...first, associationIds: [first.associationIds[0], first.associationIds[0]] }),
      withSuggestion({ ...first, associationIds: [first.associationIds[0], "not-an-association"] }),
      withSuggestion({ ...first, title: "A shit title" }),
      withSuggestion({ ...first, contributions: [first.contributions[0], first.contributions[0]] }),
    ];
    for (const r of cases) expect(checkPickable(r, opts(0))).toMatchObject({ code: "invalid_set" });
  });

  it("accepts every index of a valid set, for model and demo sets", () => {
    for (const source of ["model", "demo"] as const) {
      for (const index of [0, 1, 2]) {
        const res = checkPickable(
          row({ payload: { version: SUGGESTION_PAYLOAD_VERSION, source, suggestions: SUGGESTIONS } }),
          opts(index),
        );
        expect(res.ok && res.pickable.source).toBe(source);
        expect(res.ok && res.pickable.suggestion.title).toBe(SUGGESTIONS[index].title);
      }
    }
  });
});

describe("demoFromSuggestion", () => {
  it("builds the demo creature of the picked suggestion", () => {
    const demo = demoFromSuggestion(SET_ID, 2, SUGGESTIONS[2]);
    expect(demo).toMatchObject({
      title: SUGGESTIONS[2].title,
      description: SUGGESTIONS[2].summary,
      associationIds: SUGGESTIONS[2].associationIds,
      twist: SUGGESTIONS[2].twist,
    });
    expect(demo.id).toBe("demo-8f14e45f-2");
  });
});
