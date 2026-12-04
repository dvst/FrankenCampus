import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// The Server Action module is not loaded in unit tests.
vi.mock("../actions/act-as", () => ({ actAs: async () => ({ ok: true }) }));

import PersonaPill from "./PersonaPill";
import { getPersonaOptions } from "../../lib/persona-catalog";
import { PLAIN_STUDENT } from "../../lib/persona";

// Phase 8, requirement 3.3 and 6.1: the pill shows the persona and opens the list.
describe("PersonaPill", () => {
  const options = getPersonaOptions();
  const alex = options.find((o) => o.degreeId === "computer-engineering")!;

  it("shows icon and short label, with an accessible prefix", () => {
    const html = renderToStaticMarkup(
      <PersonaPill
        persona={{ kind: "student", degreeId: alex.degreeId, label: alex.label, icon: alex.icon, value: alex.value }}
        options={options}
      />,
    );
    expect(html).toContain("Alex · CE student");
    expect(html).toContain("💻");
    expect(html).toContain("Acting as");
  });

  it("is a closed popup button until opened", () => {
    const html = renderToStaticMarkup(<PersonaPill persona={PLAIN_STUDENT} options={options} />);
    expect(html).toContain('aria-haspopup="listbox"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('role="listbox"');
    expect(html.match(/<button/g)).toHaveLength(1);
  });

  it("can render disabled as the loading fallback", () => {
    const html = renderToStaticMarkup(<PersonaPill persona={PLAIN_STUDENT} options={[]} disabled />);
    expect(html).toMatch(/<button[^>]*disabled/);
    expect(html).toContain("Student");
  });
});
