import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
// LanguageSwitcher refreshes the router after a change.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
import FirstVisitBanner from "./FirstVisitBanner";
import SiteMenu from "./SiteMenu";
import ThemePicker from "./ThemePicker";
import { withI18n } from "./test-i18n";
import { THEMES } from "../../lib/themes";

// Phase 8, requirements 2, 3.4 and 3.5. The open/close rules themselves
// (theme chosen closes the menu and focuses the button) are in
// lib/site-menu.test.ts.
describe("SiteMenu", () => {
  it("is a closed disclosure button with an empty, hidden panel", () => {
    const html = renderToStaticMarkup(withI18n(<SiteMenu />));
    expect(html).toMatch(/<button[^>]*aria-expanded="false"[^>]*aria-controls="[^"]+"/);
    expect(html).toContain('data-tour="menu"');
    expect(html).toContain(">Menu<");
    expect(html).toMatch(/<div[^>]*hidden=""/);
    expect(html).not.toContain('role="radiogroup"');
  });

  it("holds the pages, theme, language, tour and reset, in that order, when open", () => {
    const html = renderToStaticMarkup(
      withI18n(
        <SiteMenu initialOpen nav={<nav>links</nav>} account={<button>Reset my demo identity</button>} />,
      ),
    );
    expect(html).toContain('aria-expanded="true"');
    const order = ["pages", "theme", "language", "tour", "reset"].map((s) =>
      html.indexOf(`data-menu-section="${s}"`),
    );
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain(">EN<");
    expect(html).toContain("Take the tour");
    // Disclosure, not an ARIA menu: the radio group keeps its arrow keys.
    expect(html).not.toContain('role="menu"');
  });

  it("is translated to Spanish", () => {
    const html = renderToStaticMarkup(withI18n(<SiteMenu initialOpen />, "es"));
    expect(html).toContain(">Menú<");
    expect(html).toContain("Hacer el recorrido");
  });
});

describe("ThemePicker", () => {
  it("is a radio group with one swatch per theme, labelled by the menu title", () => {
    const html = renderToStaticMarkup(withI18n(<ThemePicker labelledBy="t1" />));
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-labelledby="t1"');
    expect(html.match(/role="radio"/g)).toHaveLength(THEMES.length);
    // Roving tabindex: exactly one swatch in the Tab order.
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    // The old separate "Theme" toggle button is gone (it lives in the menu).
    expect(html).not.toContain("aria-expanded");
  });
});

describe("FirstVisitBanner", () => {
  it("renders nothing on the server, so returning visitors see no flash", () => {
    expect(renderToStaticMarkup(withI18n(<FirstVisitBanner />))).toBe("");
  });
});
