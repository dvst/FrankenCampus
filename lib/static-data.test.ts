import { describe, expect, it } from "vitest";
import associationsJson from "../data/associations.json";
import degreesJson from "../data/degrees.json";
import {
  getAssociations,
  getDegree,
  getDegreeMeta,
  getDegrees,
  getDegreesMeta,
} from "./static-data";

describe("static data", () => {
  it("returns every degree, sorted by name", () => {
    const names = getDegrees().map((d) => d.name);
    expect(names).toHaveLength(degreesJson.length);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en")));
  });

  it("finds a degree by id with its courses and returns null for unknown ids", () => {
    const first = degreesJson[0];
    expect(getDegree(first.id)).toEqual(first);
    expect(getDegree("no-such-degree")).toBeNull();
  });

  it("returns every association in file order, with only the public fields", () => {
    const list = getAssociations();
    expect(list.map((a) => a.id)).toEqual(associationsJson.map((a) => a.id));
    for (const a of list) {
      // Phase 7 profile fields (about, activities, members, brings) are public too.
      expect(Object.keys(a).sort()).toEqual([
        "about",
        "activities",
        "brings",
        "category",
        "color",
        "description",
        "id",
        "initials",
        "members",
        "name",
        "tagline",
      ]);
    }
  });

  it("has 15 associations with unique ids, initials and hex colors", () => {
    const list = getAssociations();
    expect(list).toHaveLength(15);
    expect(new Set(list.map((a) => a.id)).size).toBe(list.length);
    for (const a of list) {
      expect(a.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(a.initials).toMatch(/^[A-Z0-9]{2,5}$/);
      expect(a.color).toMatch(/^#[0-9A-F]{6}$/i);
      for (const field of [a.name, a.category, a.tagline, a.description]) {
        expect(field.trim()).not.toBe("");
      }
    }
  });

  it("treats associations without a matchable flag as matchable", () => {
    const flagged = associationsJson.filter(
      (a) => (a as { matchable?: boolean }).matchable === false,
    );
    expect(getAssociations({ matchableOnly: true })).toHaveLength(
      associationsJson.length - flagged.length,
    );
  });

  it("returns copies, so callers cannot change the shared list", () => {
    getDegrees().pop();
    expect(getDegrees()).toHaveLength(degreesJson.length);
  });
});

describe("degree meta (Phase 8)", () => {
  it("returns a copy of the meta of a known degree and null otherwise", () => {
    expect(getDegreeMeta("computer-engineering")).toMatchObject({ code: "CE", student: "Alex" });
    expect(getDegreeMeta("no-such-degree")).toBeNull();
    expect(getDegreeMeta("toString")).toBeNull();
    const all = getDegreesMeta();
    all["law"].code = "XX";
    expect(getDegreeMeta("law")?.code).toBe("LW");
  });
});
