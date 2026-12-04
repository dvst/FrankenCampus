import { describe, expect, it } from "vitest";
import { AUTHOR_NAV_ITEM, NAV_ITEMS, isActivePath } from "./nav";

// Requirement 3.1, 3.2: menu sections and the current-section rule.
const byLabel = (label: string) => NAV_ITEMS.find((i) => i.label === label)!;

function activeLabels(pathname: string): string[] {
  return NAV_ITEMS.filter((i) => isActivePath(pathname, i)).map((i) => i.label);
}

describe("NAV_ITEMS", () => {
  it("lists Home, Creatures, Associations, Lab and an authors-only My association", () => {
    expect(NAV_ITEMS.map((i) => i.label)).toEqual([
      "Home",
      "Creatures",
      "Associations",
      "Lab",
      "My association",
    ]);
    expect(NAV_ITEMS.filter((i) => i.authorsOnly)).toEqual([AUTHOR_NAV_ITEM]);
    expect(AUTHOR_NAV_ITEM.href).toBe("/author");
  });
});

describe("isActivePath", () => {
  it("marks Associations active on profile pages", () => {
    expect(activeLabels("/associations/ghoul")).toEqual(["Associations"]);
  });
  it("marks Home only on the root path", () => {
    expect(isActivePath("/", byLabel("Home"))).toBe(true);
    expect(isActivePath("/lab", byLabel("Home"))).toBe(false);
  });

  it("maps every known page to exactly one section", () => {
    const cases: [string, string][] = [
      ["/", "Home"],
      ["/creatures", "Creatures"],
      ["/creatures/otter-sql-clinic", "Creatures"],
      ["/degrees/computer-engineering", "Creatures"],
      ["/lab", "Lab"],
      ["/author", "My association"],
      ["/author/sign-in", "My association"],
    ];
    for (const [path, label] of cases) {
      expect(activeLabels(path), path).toEqual([label]);
    }
  });

  it("does not match a path that only shares a prefix", () => {
    expect(isActivePath("/laboratory", byLabel("Lab"))).toBe(false);
    expect(isActivePath("/authors", byLabel("My association"))).toBe(false);
  });

  it("marks nothing on an unknown path", () => {
    expect(activeLabels("/graveyard")).toEqual([]);
  });
});
