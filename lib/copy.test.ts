import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import {
  DECISION_STATE_ICONS,
  ICONS,
  LAB_ERROR_BANNERS,
  LAB_STATUS_BANNERS,
  STATUS_STEPS,
  decisionAnnouncement,
  decisionButtonLabel,
  pickButtonLabel,
  stitchingLabel,
} from "./copy";
import { LAB_ERROR_CODES } from "./lab-errors";
import { createT } from "./i18n/translate";

const t = createT("en");
const es = createT("es");

// Requirement 7.3: the Halloween winks are the copy of the states they belong to.
describe("Halloween winks", () => {
  it("has the four required phrases", () => {
    expect(t("lab.winks.stitching")).toBe("Stitching…");
    expect(t("lab.winks.resting")).toBe("The lab is resting for today");
    expect(t("lab.winks.alive")).toBe("It's alive!");
    expect(t("notFound.title")).toBe("This page is in the graveyard");
  });

  it("are used by the stitching, limit and success states", () => {
    expect(t("lab.states.pending.title")).toBe(t("lab.winks.stitching"));
    expect(t("lab.errors.limit_reached.title")).toBe(t("lab.winks.resting"));
    expect(t("lab.states.success.title")).toBe(t("lab.winks.alive"));
    expect(es("lab.states.pending.title")).toBe(es("lab.winks.stitching"));
    expect(es("lab.errors.limit_reached.title")).toBe(es("lab.winks.resting"));
  });
});

// Requirement 7.6: every empty, loading, error and limit state has copy.
describe("state copy", () => {
  it("has a banner style and a title and body for every lab code and state", () => {
    for (const code of LAB_ERROR_CODES) {
      expect(LAB_ERROR_BANNERS[code].icon).not.toBe("");
      expect(en.lab.errors[code].title).not.toBe("");
      expect(en.lab.errors[code].body).not.toBe("");
    }
    for (const kind of Object.keys(LAB_STATUS_BANNERS) as (keyof typeof LAB_STATUS_BANNERS)[]) {
      expect(en.lab.states[kind].title).not.toBe("");
    }
  });

  it("gives every empty state an icon, a title and a body", () => {
    expect(ICONS.emptyDegrees && ICONS.emptyFeed && ICONS.authorCreatures && ICONS.notAuthor).toBeTruthy();
    for (const key of ["degrees", "feed", "authorCreatures", "notAuthor"] as const) {
      expect(en.empty[key].title).not.toBe("");
      expect(en.empty[key].body).not.toBe("");
    }
  });

  it("ends every loading label with an ellipsis, in both languages", () => {
    for (const key of Object.keys(en.loading) as (keyof typeof en.loading)[]) {
      expect(t(`loading.${key}`)).toMatch(/…$/);
      expect(es(`loading.${key}`)).toMatch(/…$/);
    }
  });

  it("keeps the phase 3 wording for users who are not authors", () => {
    expect(t("empty.notAuthor.body")).toContain("You are not an author of any association");
  });

  it("puts the reset time in the limit detail", () => {
    expect(t("lab.limitDetail", { resetAt: "00:00 (Europe/Madrid)" })).toBe(
      "No more experiments today. The lab wakes up at 00:00 (Europe/Madrid).",
    );
  });

  it("has one icon per stage and per answer", () => {
    expect(STATUS_STEPS.map((s) => s.status)).toEqual(["proposed", "voted", "stitching", "alive"]);
    expect(Object.keys(DECISION_STATE_ICONS)).toEqual(["accepted", "declined", "pending"]);
  });
});

// Sentences built from several messages (Phase 8, requirement 5).
describe("label helpers", () => {
  it("names the associations being stitched", () => {
    expect(stitchingLabel([], t)).toBe("Stitching…");
    expect(stitchingLabel(["GHOUL"], t)).toBe("Stitching… GHOUL is joining the creature");
    expect(stitchingLabel(["A", "B", "C"], t)).toBe(
      "Stitching… A, B and C are being stitched together",
    );
    expect(stitchingLabel(["A", "B"], es)).toBe("Cosiendo… A y B se están cosiendo");
  });

  it("builds the pick and decision labels in both languages", () => {
    expect(pickButtonLabel("Title", false, t)).toBe("Bring this one to life: Title");
    expect(pickButtonLabel("Title", true, es)).toBe("Dándole vida…: Title");
    expect(decisionButtonLabel("accepted", "GHOUL", t)).toBe("Accept for GHOUL");
    expect(decisionButtonLabel("declined", "GHOUL", es)).toBe("Rechazar en nombre de GHOUL");
    expect(decisionAnnouncement("GHOUL", "accepted", "Stitching", t)).toBe(
      "GHOUL accepted. Status now: Stitching.",
    );
    expect(decisionAnnouncement("GHOUL", "declined", "Votada", es)).toBe(
      "GHOUL ha rechazado. Estado actual: Votada.",
    );
  });
});
