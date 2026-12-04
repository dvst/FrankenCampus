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

// Phase 8, requirement 3.2: the lean bar shows Creatures, Lab, Associations
// (the logo is the link home; My association is added for authors only).
describe("BAR_NAV_ITEMS", () => {
  it("lists Creatures, Lab and Associations, left to right", async () => {
    const { BAR_NAV_ITEMS } = await import("./nav");
    expect(BAR_NAV_ITEMS.map((i) => i.href)).toEqual(["/creatures", "/lab", "/associations"]);
    expect(BAR_NAV_ITEMS.some((i) => i.authorsOnly)).toBe(false);
  });
});

// Phase 8, requirement 5: menu labels in the active language, same links.
describe("navLabels and localizeNavItem", () => {
  it("translates every item without changing hrefs", async () => {
    const { createT } = await import("./i18n/translate");
    const { localizeNavItem, navLabels } = await import("./nav");
    const es = navLabels(createT("es"));
    expect(es.menu).toBe("Menú");
    expect(es.items["/creatures"]).toBe("Criaturas");
    expect(Object.keys(es.items)).toEqual(NAV_ITEMS.map((i) => i.href));
    const author = localizeNavItem(AUTHOR_NAV_ITEM, createT("es"));
    expect(author).toMatchObject({ href: "/author", label: "Mi asociación" });
    expect(navLabels(createT("en")).items["/lab"]).toBe("Lab");
  });
});
