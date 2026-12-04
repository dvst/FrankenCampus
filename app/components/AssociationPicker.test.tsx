import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { tEn, withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
import AssociationPicker, {
  filterAssociations,
  toggleSelection,
} from "./AssociationPicker";
import PairSummary from "./PairSummary";
import type { Association } from "../../lib/types";

function make(n: number): Association[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `a${i}`,
    name: `Assoc ${i}`,
    initials: `A${i}`,
    category: i % 2 ? "ai" : "law",
    color: "#7C5CFF",
    tagline: `Tagline ${i}`,
    description: "d",
    about: `About ${i}`,
    activities: ["a", "b", "c"],
    members: "m",
    brings: `Brings ${i}`,
  }));
}

// Requirements 3.1, 3.2, 3.4-3.6.
describe("toggleSelection", () => {
  it("adds, removes and never exceeds the max", () => {
    expect(toggleSelection([], "a", 2)).toEqual(["a"]);
    expect(toggleSelection(["a"], "b", 2)).toEqual(["a", "b"]);
    expect(toggleSelection(["a", "b"], "c", 2)).toEqual(["a", "b"]);
    expect(toggleSelection(["a", "b"], "a", 2)).toEqual(["b"]);
  });
});

describe("filterAssociations", () => {
  const items = make(4);
  it("matches name or category, ignoring case", () => {
    expect(filterAssociations(items, "assoc 2")).toHaveLength(1);
    expect(filterAssociations(items, "LAW")).toHaveLength(2);
    expect(filterAssociations(items, "  ")).toHaveLength(4);
    expect(filterAssociations(items, "zzz")).toHaveLength(0);
  });
});

describe("AssociationPicker", () => {
  const render = (n: number, selected: string[]) =>
    renderToStaticMarkup(
      <AssociationPicker associations={make(n)} selected={selected} onChange={() => {}} />,
    );

  it("renders a fieldset of checkboxes with name and tagline", () => {
    const html = render(3, []);
    expect(html).toContain("<fieldset");
    expect(html.match(/type="checkbox"/g)).toHaveLength(3);
    expect(html).toContain("Tagline 1");
    expect(html).toContain('aria-checked="false"');
  });

  it("marks selected cards and locks the rest once 2 are chosen", () => {
    const html = render(3, ["a0", "a1"]);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(2);
    expect(html).toContain("✓");
    expect(html.match(/disabled=""/g)).toHaveLength(1);
    expect(html).toContain("deselect one first");
  });

  it("shows the filter only above 8 items", () => {
    expect(render(8, [])).not.toContain('type="search"');
    expect(render(9, [])).toContain('type="search"');
  });
});

describe("PairSummary", () => {
  it("joins the initials with a plus sign", () => {
    const [a, b] = make(2);
    const html = renderToStaticMarkup(<PairSummary t={tEn} selected={[a, b]} />);
    expect(html).toContain("Selected pair: Assoc 0 + Assoc 1");
    expect(html).toContain(">A0<");
    expect(html).toContain(">+<");
  });

  it("prompts when nothing is chosen", () => {
    expect(renderToStaticMarkup(<PairSummary t={tEn} selected={[]} />)).toContain(
      "Choose 2 associations",
    );
  });
});

// Requirement 5.4: each card keeps its tagline and gets a "More" popover button.
describe("AssociationPicker profile info", () => {
  it("shows the tagline and a collapsed More button with about and brings", () => {
    const html = renderToStaticMarkup(
      <AssociationPicker associations={make(2)} selected={[]} onChange={() => {}} />,
    );
    expect(html).toContain("Tagline 0");
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("More about Assoc 0");
    expect(html).toContain("About 1");
    expect(html).toContain("Brings 1");
    expect(html).toMatch(/role="dialog"[^>]*hidden/);
  });
});
