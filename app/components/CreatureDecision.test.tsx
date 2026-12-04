import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup as renderMarkup } from "react-dom/server";
import { withI18n } from "./test-i18n";

// English dictionary for Client Components that call useT() (Phase 8, req 5).
const renderToStaticMarkup = (node: ReactNode) => renderMarkup(withI18n(node));
import type { PairAnswer } from "@/lib/decision";
import { getAssociations } from "@/lib/static-data";
import type { CreatureStatus } from "@/lib/types";

// The Server Action module needs a request; the markup tests never call it.
vi.mock("@/app/actions/decision", () => ({ decideAction: async () => ({ ok: false }) }));

import CreatureDecision from "./CreatureDecision";

// Phase 8, requirement 8.1, 8.3: both answers for everyone, buttons named
// with the association only for the eligible author.
const all = getAssociations();
const pair = ["ghoul", "isa"].map((id) => all.find((a) => a.id === id)!);

function render(
  status: CreatureStatus,
  eligible: string[],
  answers: PairAnswer[] = [
    { associationId: "ghoul", state: "accepted" },
    { associationId: "isa", state: "pending" },
  ],
) {
  return renderToStaticMarkup(
    <CreatureDecision
      creatureId="c1"
      status={status}
      associations={pair}
      answers={answers}
      eligibleAssociationIds={eligible}
    />,
  );
}

describe("CreatureDecision", () => {
  it("shows both answers with their labels to every viewer", () => {
    const html = render("stitching", []);
    expect(html).toContain(pair[0].name);
    expect(html).toContain(pair[1].name);
    expect(html).toContain("Accepted");
    expect(html).toContain("Waiting");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("<textarea");
    expect(html).toContain("Only authors of this creature");
  });

  it("gives the eligible author named buttons and the note, for its association only", () => {
    const html = render("stitching", ["isa"]);
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toContain(`aria-label="Accept for ${pair[1].name}"`);
    expect(html).toContain(`aria-label="Decline for ${pair[1].name}"`);
    expect(html).not.toContain(`Accept for ${pair[0].name}`);
    expect(html).toContain("Next step (optional)");
    expect(html).toContain('role="status"');
  });

  it("marks the current answer as pressed", () => {
    const html = render("stitching", ["ghoul"]);
    expect(html).toMatch(/aria-label="Accept for [^"]+" aria-pressed="true"/);
    expect(html).toMatch(/aria-label="Decline for [^"]+" aria-pressed="false"/);
  });

  it("has no buttons once the creature is alive", () => {
    const html = render("alive", ["ghoul"], [
      { associationId: "ghoul", state: "accepted" },
      { associationId: "isa", state: "accepted" },
    ]);
    expect(html).not.toContain("<button");
    expect(html).toContain("Both associations accepted");
  });
});

// Phase 8, requirement 5.1: the decision box in Spanish.
describe("CreatureDecision in Spanish", () => {
  it("labels the answers, buttons and note in Spanish", () => {
    const html = renderMarkup(
      withI18n(
        <CreatureDecision
          creatureId="c1"
          status="stitching"
          associations={pair}
          answers={[
            { associationId: "ghoul", state: "accepted" },
            { associationId: "isa", state: "pending" },
          ]}
          eligibleAssociationIds={["isa"]}
        />,
        "es",
      ),
    );
    expect(html).toContain("Respuestas de las asociaciones");
    expect(html).toContain("Aceptada");
    expect(html).toContain("En espera");
    expect(html).toContain(`aria-label="Aceptar en nombre de ${pair[1].name}"`);
    expect(html).toContain(">Rechazar</button>");
    expect(html).toContain("Siguiente paso (opcional)");
    expect(html).not.toContain("Accepted");
  });
});
