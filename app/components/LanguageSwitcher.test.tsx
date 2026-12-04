import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// next/navigation's router is only available inside the App Router.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import I18nProvider from "./I18nProvider";
import LanguageSwitcher, { LanguageSwitch } from "./LanguageSwitcher";
import { messagesFor } from "../../lib/i18n/translate";

// Phase 8, requirement 5.2: EN / ES toggle buttons, keyboard operable
// (native buttons) with the current language marked by aria-pressed.
describe("LanguageSwitcher", () => {
  it("marks the active language and names each one in its own language", () => {
    const html = renderToStaticMarkup(
      <I18nProvider value={{ locale: "es", messages: messagesFor("es") }}>
        <LanguageSwitcher />
      </I18nProvider>,
    );
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Idioma"');
    expect(html).toMatch(/<button[^>]*lang="en"[^>]*aria-label="English"[^>]*aria-pressed="false"/);
    expect(html).toMatch(/<button[^>]*lang="es"[^>]*aria-label="Español"[^>]*aria-pressed="true"/);
    expect(html).toContain(">EN<");
    expect(html).toContain(">ES<");
  });

  it("renders a disabled fallback with no pressed state before the locale is known", () => {
    const html = renderToStaticMarkup(<LanguageSwitch locale={null} label="Language" disabled />);
    expect(html.match(/<button[^>]*disabled/g)).toHaveLength(2);
    expect(html).not.toContain("aria-pressed");
  });
});
