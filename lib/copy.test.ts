import { describe, expect, it } from "vitest";
import {
  CREATURE_NOT_FOUND_COPY,
  EMPTY_COPY,
  ERROR_COPY,
  LAB_ERROR_COPY,
  LAB_SERVER_COPY,
  LAB_STATUS_COPY,
  LINK_ASSOCIATION_COPY,
  LOADING_COPY,
  NOT_FOUND_COPY,
  NOTIFICATIONS_COPY,
  REPORT_ERROR_COPY,
  SIGN_IN_COPY,
  STITCH_ERROR_COPY,
  VOTE_ERROR_COPY,
  WINKS,
  labLimitDetail,
} from "./copy";

// Requirement 7.3: the Halloween winks live in the centralised microcopy and
// are the copy of the states they belong to.
describe("Halloween winks", () => {
  it("has the four required phrases", () => {
    expect(WINKS).toEqual({
      stitching: "Stitching…",
      labResting: "The lab is resting for today",
      alive: "It's alive!",
      graveyard: "This page is in the graveyard",
    });
  });

  it("are used by the stitching, limit, success and 404 states", () => {
    expect(LAB_STATUS_COPY.pending.title).toBe(WINKS.stitching);
    expect(LOADING_COPY.stitchButton).toBe(WINKS.stitching);
    expect(LAB_ERROR_COPY.limit_reached.title).toBe(WINKS.labResting);
    expect(LAB_STATUS_COPY.success.title).toBe(WINKS.alive);
    expect(NOT_FOUND_COPY.title).toBe(WINKS.graveyard);
  });
});

// Requirement 7.6: every empty, loading, error and limit state has copy.
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

describe("state copy", () => {
  const groups = {
    EMPTY_COPY,
    LOADING_COPY,
    ERROR_COPY,
    NOT_FOUND_COPY,
    CREATURE_NOT_FOUND_COPY,
    VOTE_ERROR_COPY,
    REPORT_ERROR_COPY,
    STITCH_ERROR_COPY,
    NOTIFICATIONS_COPY,
    SIGN_IN_COPY,
    LINK_ASSOCIATION_COPY,
    LAB_ERROR_COPY,
    LAB_STATUS_COPY,
    LAB_SERVER_COPY,
  };

  it.each(Object.entries(groups))("%s has no empty text", (_name, group) => {
    const all = strings(group);
    expect(all.length).toBeGreaterThan(0);
    for (const text of all) expect(text.trim()).not.toBe("");
  });

  it("gives every empty state an icon, a title and a body", () => {
    for (const key of ["degrees", "feed", "authorCreatures", "notAuthor"] as const) {
      const state = EMPTY_COPY[key];
      expect(state.icon).not.toBe("");
      expect(state.title).not.toBe("");
      expect(state.body).not.toBe("");
    }
  });

  it("ends every loading label with an ellipsis", () => {
    for (const text of Object.values(LOADING_COPY)) expect(text).toMatch(/…$/);
  });

  it("keeps the phase 3 wording for users who are not authors", () => {
    expect(EMPTY_COPY.notAuthor.body).toContain(
      "You are not an author of any association",
    );
  });

  it("puts the reset time in the limit detail", () => {
    expect(labLimitDetail("00:00 (Europe/Madrid)")).toBe(
      "No more experiments today. The lab wakes up at 00:00 (Europe/Madrid).",
    );
  });
});
