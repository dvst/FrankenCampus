import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { tEn, withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
import { getAssociations } from "../../lib/static-data";
import type { Creature } from "../../lib/types";
import AuthorCreatureMeta from "./AuthorCreatureMeta";
import CreatureCard from "./CreatureCard";
import CreatureDetails from "./CreatureDetails";

// Phase 7 requirement 1.8: a creature whose association count is not 2 shows a
// visible "Legacy" marker on the card, the detail and the author grid.
const associations = getAssociations();
const [a, b, c] = associations;

function creature(associationIds: string[]): Creature {
  return {
    id: "test-creature",
    title: "Test creature",
    summary: "Summary.",
    description: "A short description.",
    topic: "a topic",
    contributions: associationIds.map((associationId) => ({ associationId, role: "Helps." })),
    format: "talk",
    status: "proposed",
    votes: 1,
    associationIds,
  } as Creature;
}

const PAIR = [a.id, b.id];
const LEGACY = [[a.id], [a.id, b.id, c.id]];
const BADGE = 'data-testid="legacy-badge"';

describe("Legacy badge in CreatureDetails", () => {
  for (const variant of ["card", "detail"] as const) {
    it(`is hidden for a pair (${variant})`, () => {
      const html = renderToStaticMarkup(
        <CreatureDetails t={tEn} creature={creature(PAIR)} associations={associations} variant={variant} />,
      );
      expect(html).not.toContain(BADGE);
    });
    it.each(LEGACY)(`is shown for a legacy creature with %s ids (${variant})`, (...ids) => {
      const html = renderToStaticMarkup(
        <CreatureDetails t={tEn} creature={creature(ids)} associations={associations} variant={variant} />,
      );
      expect(html).toContain(BADGE);
      expect(html).toContain("Legacy");
    });
  }
});

describe("Legacy badge in CreatureCard", () => {
  const render = (ids: string[]) =>
    renderToStaticMarkup(
      <CreatureCard t={tEn} creature={creature(ids)} associations={associations} voted={false} threshold={5} />,
    );
  it("is hidden for a pair", () => {
    expect(render(PAIR)).not.toContain(BADGE);
  });
  it("shows only the first two association badges of a legacy creature (req 2.5)", () => {
    // Contributions are kept to the pair so only the badges row could show c.
    const legacy = { ...creature([a.id, b.id, c.id]), contributions: creature(PAIR).contributions };
    const html = renderToStaticMarkup(
      <CreatureCard t={tEn} creature={legacy} associations={associations} voted={false} threshold={2} />,
    );
    expect(html).toContain(`>${a.initials}</span>`);
    expect(html).toContain(`>${b.initials}</span>`);
    expect(html).not.toContain(`background:${c.color}`);
  });
  it.each(LEGACY)("is shown for a legacy creature with %s ids", (...ids) => {
    expect(render(ids)).toContain(BADGE);
  });
});

describe("Legacy badge in the author grid card", () => {
  const render = (count: number) =>
    renderToStaticMarkup(<AuthorCreatureMeta t={tEn} status="proposed" votes={2} associationCount={count} />);
  it("is hidden for a pair and keeps status and votes", () => {
    const html = render(2);
    expect(html).not.toContain(BADGE);
    expect(html).toContain("2 votes");
  });
  it.each([1, 3, 4])("is shown for %s associations", (count) => {
    const html = render(count);
    expect(html).toContain(BADGE);
    expect(html).toContain("Legacy");
  });
  it("uses the singular for one vote", () => {
    expect(renderToStaticMarkup(<AuthorCreatureMeta t={tEn} status="voted" votes={1} associationCount={2} />)).toContain("1 vote<");
  });
});
