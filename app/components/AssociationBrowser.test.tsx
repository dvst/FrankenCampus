import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// useSearchParams only works inside the App Router; each test sets the URL.
let search = "";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search) }));

import AssociationBrowser from "./AssociationBrowser";
import { withI18n } from "./test-i18n";
import { buildSearchIndex } from "../../lib/association-search";
import { getAssociations } from "../../lib/static-data";

// Phase 8, requirement 11: labelled search box, interest chips as toggle
// buttons, an announced result count and an empty state, read from ?q=&interest=.

const EN = getAssociations({ locale: "en" });
const ES = getAssociations({ locale: "es" });
const INDEX = buildSearchIndex(EN, ES);

function render(query: string, locale: "en" | "es" = "en") {
  search = query;
  return renderToStaticMarkup(
    withI18n(
      <AssociationBrowser associations={locale === "es" ? ES : EN} index={INDEX} />,
      locale,
    ),
  );
}

describe("AssociationBrowser", () => {
  it("shows a labelled search box, the interest chips and every association", () => {
    const html = render("");
    const id = /<label for="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}"`);
    expect(html).toContain(">Search associations<");
    expect(html).toContain('type="search"');
    expect(html).toContain('aria-label="Filter by interest"');
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(4);
    expect(html).toMatch(/role="status"[^>]*aria-live="polite"[^>]*>15 associations</);
    expect(html.match(/<li /g)).toHaveLength(EN.length);
  });

  it("starts from the query and interest in the URL", () => {
    const html = render("q=linux&interest=tech");
    expect(html).toContain('value="linux"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Tech</);
    expect(html).toContain(">1 association<");
    expect(html).toContain("GHOUL");
  });

  it("ignores an unknown interest", () => {
    const html = render("interest=ghosts");
    expect(html).not.toContain('aria-pressed="true"');
    expect(html.match(/<li /g)).toHaveLength(EN.length);
  });

  it("shows the empty state with a way to clear the search", () => {
    const html = render("q=zzzunknownzzz");
    expect(html).toContain(">0 associations<");
    expect(html).toContain(">No association matches<");
    expect(html).toContain(">Clear search<");
    expect(html).not.toContain("<li ");
  });

  it("speaks Spanish and matches Spanish words", () => {
    const html = render("q=cohetes", "es");
    expect(html).toContain(">Buscar asociaciones<");
    expect(html).toContain(">Tecnología<");
    expect(html).toContain("Ad Monstra");
    expect(html).toMatch(/>\d+ asociaci(ón|ones)</);
  });
});
