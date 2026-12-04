import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { tEn, withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
vi.mock("../actions/act-as", () => ({ actAs: async () => ({ ok: true }) }));
import { getAssociations, getDegrees } from "../../lib/static-data";
import type { Creature } from "../../lib/types";
import CreatureCard from "./CreatureCard";
import DegreeCard from "./DegreeCard";
import DegreeChip from "./DegreeChip";
import DegreePicker from "./DegreePicker";

// Phase 8, requirement 1.2: one shared degree chip wherever a degree is shown.
const CHIP = "data-degree-chip";

describe("DegreeChip", () => {
  const props = { icon: "💻", code: "CE", color: "#38BDF8", name: "Computer Engineering" };

  it("shows icon and code on the degree colour, and reads the full name", () => {
    const html = renderToStaticMarkup(<DegreeChip {...props} />);
    expect(html).toContain("background:#38BDF8");
    expect(html).toMatch(/<abbr[^>]*title="Computer Engineering"[^>]*>CE<\/abbr>/);
    expect(html).toContain(">Computer Engineering</span>");
    expect(html).toContain("💻");
  });

  it("is hidden from screen readers when decorative", () => {
    const html = renderToStaticMarkup(<DegreeChip {...props} decorative />);
    expect(html).toMatch(/^<span[^>]*aria-hidden="true"/);
    expect(html).not.toContain(">Computer Engineering</span>");
  });
});

describe("degree chips in context", () => {
  const associations = getAssociations();
  const [a, b] = associations;

  it("creature cards show one chip per degree", () => {
    const creature = {
      id: "test-creature",
      title: "Test creature",
      summary: "Summary.",
      topic: "a topic",
      contributions: [],
      format: "talk",
      status: "proposed",
      votes: 1,
      associationIds: [a.id, b.id],
      degreeIds: ["computer-engineering", "law"],
    } as unknown as Creature;
    const html = renderToStaticMarkup(
      <CreatureCard t={tEn} creature={creature} associations={[a, b]} voted={false} threshold={5} />,
    );
    expect(html.match(new RegExp(CHIP, "g"))).toHaveLength(2);
    expect(html).toContain(">CE</abbr>");
    expect(html).toContain(">LW</abbr>");
  });

  it("creature cards show Spanish degree names in Spanish", () => {
    const creature = {
      id: "c",
      title: "T",
      summary: "S",
      topic: "t",
      contributions: [],
      format: "talk",
      status: "proposed",
      votes: 0,
      associationIds: [a.id, b.id],
      degreeIds: ["law"],
    } as unknown as Creature;
    const html = renderToStaticMarkup(
      <CreatureCard t={tEn} creature={creature} associations={[a, b]} voted={false} threshold={5} locale="es" />,
    );
    expect(html).toContain('title="Derecho"');
  });

  it("the degree index and the lab picker show a chip for every degree", () => {
    for (const d of getDegrees()) {
      expect(renderToStaticMarkup(<DegreeCard degree={d} />), d.id).toContain(CHIP);
    }
    const html = renderToStaticMarkup(
      <DegreePicker
        degrees={[{ id: "law", name: "Law", icon: "⚖", code: "LW", color: "#FBBF24" }, { id: "x", name: "X" }]}
        selected=""
        onChange={() => {}}
      />,
    );
    expect(html.match(new RegExp(CHIP, "g"))).toHaveLength(1);
  });
});
