import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ActivityChart, { MAX_DOTS } from "./ActivityChart";
import AssociationTabs from "./AssociationTabs";
import AssociationCreatureList, { filterCreatureItems } from "./AssociationCreatureList";
import { mergeWaiting } from "./WaitingList";
import { withI18n } from "./test-i18n";
import { activitySeries, type ActivityRow } from "../../lib/association-stats";

// Phase 8, requirement 12: dot matrix with a text alternative, keyboard tabs,
// creature search and status chips, and a waiting list that keeps its boxes.

const NOW = Date.UTC(2026, 10, 18, 12);

function row(id: string, status: ActivityRow["status"], createdAt: number): ActivityRow {
  return {
    creatureId: id,
    status,
    createdAt: new Date(createdAt).toISOString(),
    votedAt: null,
    stitchingAt: null,
    aliveAt: null,
    decision: null,
    answeredAt: null,
    answers: {},
  };
}

describe("ActivityChart", () => {
  const rows = Array.from({ length: MAX_DOTS + 3 }, (_, i) => row(`c${i}`, "alive", NOW - 1000 * i));
  const week = activitySeries(rows, "week", NOW, "basic");
  const month = activitySeries(rows, "month", NOW, "basic");

  it("hides the drawing from screen readers and gives the numbers as a table", () => {
    const html = renderToStaticMarkup(
      withI18n(<ActivityChart week={week} month={month} source="basic" />),
    );
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("<caption>Creature events per week, last 8 weeks</caption>");
    expect(html.match(/<tr>/g)).toHaveLength(9);
    expect(html).toContain(`<td>${MAX_DOTS + 3}</td>`);
    // Extra events are summed up above the column.
    expect(html).toContain(">+3<");
    expect(html).toContain(`${MAX_DOTS + 3} events in the last 8 weeks`);
    expect(html).toContain("Nothing in the previous 8 weeks to compare with");
  });

  it("has a Week/Month toggle with the week pressed first", () => {
    const html = renderToStaticMarkup(
      withI18n(<ActivityChart week={week} month={month} source="timeline" />),
    );
    expect(html).toContain('role="group" aria-label="Show activity by"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Week</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Month</);
  });

  it("is in Spanish too", () => {
    const html = renderToStaticMarkup(
      withI18n(<ActivityChart week={week} month={month} source="timeline" />, "es"),
    );
    expect(html).toContain("Actividad de costura");
    expect(html).toContain(">Semana<");
  });
});

describe("AssociationTabs", () => {
  it("renders a tablist with one tab stop and the About panel shown", () => {
    const html = renderToStaticMarkup(
      withI18n(
        <AssociationTabs
          panels={{ about: <p>about</p>, creatures: <p>cards</p>, "next-steps": <p>steps</p> }}
        />,
      ),
    );
    expect(html).toContain('role="tablist" aria-label="About this association"');
    expect(html.match(/role="tab"/g)).toHaveLength(3);
    expect(html.match(/tabindex="0"/g)?.length).toBeGreaterThanOrEqual(1);
    expect(html.match(/role="tab"[^>]*tabindex="-1"/g)).toHaveLength(2);
    expect(html).toMatch(/aria-selected="true"[^>]*>About</);
    expect(html).toMatch(/id="creatures" role="tabpanel"[^>]*hidden=""/);
    expect(html).toMatch(/id="about" role="tabpanel"(?![^>]*hidden)/);
  });
});

describe("AssociationCreatureList", () => {
  const items = [
    { id: "a", status: "alive" as const, text: "robot on trial mock-trial", card: <p>A</p> },
    { id: "b", status: "voted" as const, text: "pirate pitch jam hackathon", card: <p>B</p> },
  ];

  it("filters by every word and by status", () => {
    expect(filterCreatureItems(items, "", null).map((i) => i.id)).toEqual(["a", "b"]);
    expect(filterCreatureItems(items, "Pitch JAM", null).map((i) => i.id)).toEqual(["b"]);
    expect(filterCreatureItems(items, "", "alive").map((i) => i.id)).toEqual(["a"]);
    expect(filterCreatureItems(items, "pitch", "alive")).toEqual([]);
  });

  it("shows a labelled search box, status chips and the count", () => {
    const html = renderToStaticMarkup(withI18n(<AssociationCreatureList items={items} empty={null} />));
    expect(html).toContain(">Search these creatures<");
    expect(html).toContain('aria-label="Filter by status"');
    expect(html.match(/aria-pressed=/g)).toHaveLength(5);
    expect(html).toMatch(/role="status"[^>]*>2 creatures</);
  });

  it("shows the empty state when the association has no creature", () => {
    const html = renderToStaticMarkup(
      withI18n(<AssociationCreatureList items={[]} empty={<p>nothing yet</p>} />),
    );
    expect(html).toBe("<p>nothing yet</p>");
  });
});

describe("mergeWaiting", () => {
  it("keeps answered boxes in place and appends new ones", () => {
    const kept = [
      { id: "a", node: "a1" },
      { id: "b", node: "b1" },
    ];
    const latest = [
      { id: "b", node: "b2" },
      { id: "c", node: "c2" },
    ];
    expect(mergeWaiting(kept, latest)).toEqual([
      { id: "a", node: "a1" },
      { id: "b", node: "b2" },
      { id: "c", node: "c2" },
    ]);
  });
});
