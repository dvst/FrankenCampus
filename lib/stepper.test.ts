import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import { createT } from "./i18n/translate";
import { nextStepText, stepsFor } from "./stepper";
import type { CreatureStatus } from "./types";

const t = createT("en");
const NEXT_STEP_COPY = en.nextStep;

const STATUSES: CreatureStatus[] = ["proposed", "voted", "stitching", "alive"];

// Requirement 5.1: past stages done, the current one highlighted, future ones
// upcoming. Checked for every database status value.
describe("stepsFor", () => {
  it("lists the four stages in order for every status", () => {
    for (const status of STATUSES) {
      expect(stepsFor(status, t).map((s) => s.label)).toEqual([
        "Proposed",
        "Voted",
        "Stitching",
        "Alive",
      ]);
    }
  });

  it.each(STATUSES.map((s, i) => [s, i] as const))(
    "marks stages before %s done, it current and later ones upcoming",
    (status, index) => {
      const states = stepsFor(status, t).map((s) => s.state);
      expect(states.filter((s) => s === "current")).toHaveLength(1);
      expect(states.indexOf("current")).toBe(index);
      states.forEach((state, i) => {
        if (i < index) expect(state).toBe("done");
        if (i > index) expect(state).toBe("upcoming");
      });
    },
  );

  it("gives every stage an icon, a label and the required tooltip line", () => {
    expect(stepsFor("proposed", t).map((s) => s.tooltip)).toEqual([
      "Someone had the idea; it needs votes.",
      "It reached the votes; waiting for associations.",
      "Associations are building it.",
      "It's alive! Now a real project.",
    ]);
    for (const step of stepsFor("alive", t)) {
      expect(step.icon.length).toBeGreaterThan(0);
      expect(step.label.length).toBeGreaterThan(0);
    }
  });
});

// Requirement 5.4: the detail page says what the user can do now.
describe("nextStepText", () => {
  it("has student wording for every stage", () => {
    for (const status of STATUSES) {
      expect(nextStepText(status, false, t)).toBe(NEXT_STEP_COPY.student[status]);
    }
  });

  it("uses author wording only while the creature takes responses", () => {
    expect(nextStepText("voted", true, t)).toBe(NEXT_STEP_COPY.author.voted);
    expect(nextStepText("stitching", true, t)).toBe(
      NEXT_STEP_COPY.author.stitching,
    );
    expect(nextStepText("proposed", true, t)).toBe(
      NEXT_STEP_COPY.student.proposed,
    );
    expect(nextStepText("alive", true, t)).toBe(NEXT_STEP_COPY.student.alive);
  });
});
