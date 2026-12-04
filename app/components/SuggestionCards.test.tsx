import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import SuggestionCards from "./SuggestionCards";
import { pickButtonLabel } from "../../lib/copy";
import en from "../../messages/en.json";
import { tEn, withI18n } from "./test-i18n";

const LAB_PICK_COPY = en.lab.pick;
import { buildDemoSuggestions } from "../../lib/demo-suggestions";
import { getAssociations } from "../../lib/static-data";

// Phase 8, requirement 9.5: the 3 suggestions side by side, each with its
// pair, title, topic, twist, contributions and a pick button named after it.
const SUGGESTIONS = buildDemoSuggestions({ idea: "robots that help in court", degreeId: "law" });
const ASSOCIATIONS = getAssociations({ matchableOnly: true });
const byId = new Map(ASSOCIATIONS.map((a) => [a.id, a]));

function render(
  props: Partial<Parameters<typeof SuggestionCards>[0]> = {},
  locale: "en" | "es" = "en",
) {
  return renderToStaticMarkup(
    withI18n(
      <SuggestionCards
        suggestions={SUGGESTIONS}
        source="model"
        associations={ASSOCIATIONS}
        onPick={() => {}}
        {...props}
      />,
      locale,
    ),
  );
}

const escape = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");

describe("SuggestionCards", () => {
  it("renders 3 cards in a list labelled by the heading", () => {
    const html = render();
    expect(html.match(/<article/g)).toHaveLength(3);
    expect(html.match(/<li class/g)).toHaveLength(3);
    const heading = /<h2 id="([^"]+)"[^>]*>([^<]+)<\/h2>/.exec(html);
    expect(heading?.[2]).toBe(LAB_PICK_COPY.resultsHeading);
    expect(html).toMatch(new RegExp(`<ol[^>]*role="list"[^>]*aria-labelledby="${heading?.[1]}"`));
  });

  it("shows pair, title, topic, twist and contributions of each suggestion", () => {
    const html = render();
    for (const s of SUGGESTIONS) {
      expect(html).toContain(escape(s.title));
      expect(html).toContain(escape(s.topic));
      expect(html).toContain(escape(s.twist));
      expect(html).toContain(escape(s.associationIds.map((id) => byId.get(id)!.name).join(" + ")));
      for (const c of s.contributions) expect(html).toContain(escape(c.role));
    }
  });

  it("names each pick button with the visible text and the title", () => {
    const html = render();
    const labels = [...html.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(labels).toEqual(SUGGESTIONS.map((s) => escape(pickButtonLabel(s.title, false, tEn))));
    expect(labels.every((l) => l.startsWith(LAB_PICK_COPY.pick))).toBe(true);
    expect(html.match(/<button type="button"/g)).toHaveLength(3);
  });

  it("marks the card being picked and disables the buttons", () => {
    const html = render({ pickingIndex: 1, disabled: true });
    expect(html.match(/<button[^>]*disabled/g)).toHaveLength(3);
    expect(html).toContain(escape(pickButtonLabel(SUGGESTIONS[1].title, true, tEn)));
    expect(html).toContain(LAB_PICK_COPY.picking);
  });

  // Phase 8, requirement 5.1: the comparison UI follows the language.
  it("renders the headings and buttons in Spanish", () => {
    const html = render({}, "es");
    expect(html).toContain("Tus 3 sugerencias");
    expect(html).toContain(">Dar vida a esta</button>");
    expect(html).toContain("Qué aporta cada asociación");
    expect(html).not.toContain("Bring this one to life");
  });

  it("explains demo sets are not saved", () => {
    expect(render({ source: "demo" })).toContain(escape(LAB_PICK_COPY.resultsDemoHelp));
  });
});
