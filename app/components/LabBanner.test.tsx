import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LabBanner from "./LabBanner";
// Relative imports: Vitest has no path aliases configured.
import en from "../../messages/en.json";
import { tEn, tEs } from "./test-i18n";

const LAB_ERROR_COPY = en.lab.errors;
const LAB_STATUS_COPY = en.lab.states;
const DEMO_COPY = en.demo;
import { LAB_ERROR_CODES, fallsBackToDemo } from "../../lib/lab-errors";

// Requirement 6.5, 6.6, 6.11: the lab banner is always rendered, with one
// themed error banner per typed code and a themed status banner otherwise.

const noop = () => {};
const esc = (s: string) => s.replace(/'/g, "&#x27;");

describe("LabBanner error banners", () => {
  for (const code of LAB_ERROR_CODES) {
    it(`shows the themed banner for ${code} as an alert`, () => {
      const html = renderToStaticMarkup(
        <LabBanner state={{ kind: "error", code }} onDemo={noop} t={tEn} />,
      );
      expect(html).toContain('role="alert"');
      expect(html).toContain(`data-lab-banner="${code}"`);
      expect(html).toContain(esc(LAB_ERROR_COPY[code].title));
      expect(html).toContain(esc(LAB_ERROR_COPY[code].body));
    });
  }

  it("each code has its own title", () => {
    const titles = LAB_ERROR_CODES.map((c) => LAB_ERROR_COPY[c].title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("offers demo mode exactly for the demo fallback codes", () => {
    for (const code of LAB_ERROR_CODES) {
      const html = renderToStaticMarkup(
        <LabBanner state={{ kind: "error", code }} onDemo={noop} t={tEn} />,
      );
      expect(html.includes("Try demo mode")).toBe(fallsBackToDemo(code));
    }
  });

  it("says demo mode is active, with a Demo tag, when a demo creature is shown", () => {
    const html = renderToStaticMarkup(
      <LabBanner state={{ kind: "error", code: "model_unavailable" }} onDemo={noop} demoShown t={tEn} />,
    );
    expect(html).toContain(`>${DEMO_COPY.tag}</span>`);
    expect(html).toContain(DEMO_COPY.note);
    expect(html).toContain("Show another example");
  });

  it("shows the server detail instead of the default body, never anything else", () => {
    const html = renderToStaticMarkup(
      <LabBanner
        state={{
          kind: "error",
          code: "limit_reached",
          message: { messageKey: "lab.limitDetail", messageVars: { resetAt: "00:00" } },
        }} t={tEn}
      />,
    );
    expect(html).toContain("No more experiments today. The lab wakes up at 00:00.");
    expect(html).toContain(esc(LAB_ERROR_COPY.limit_reached.title));
  });

  it("offers Retry for errors a retry can fix, and not for rejected input", () => {
    const retry = (code: (typeof LAB_ERROR_CODES)[number]) =>
      renderToStaticMarkup(<LabBanner state={{ kind: "error", code }} canRetry t={tEn} />).includes(
        ">Retry</button>",
      );
    expect(retry("model_unavailable")).toBe(true);
    expect(retry("invalid_output")).toBe(true);
    expect(retry("input_rejected")).toBe(false);
    expect(retry("limit_reached")).toBe(false);
  });
});

describe("LabBanner in Spanish (Phase 8, req 5.1)", () => {
  it("shows the themed title, body and actions in Spanish", () => {
    const html = renderToStaticMarkup(
      <LabBanner state={{ kind: "error", code: "model_unavailable" }} onDemo={noop} canRetry t={tEs} />,
    );
    expect(html).toContain("Se ha ido la luz en el laboratorio");
    expect(html).toContain(">Reintentar</button>");
    expect(html).toContain("Probar el modo demo");
    expect(html).not.toContain("Retry");
  });
});

describe("LabBanner status banners", () => {
  it("shows a themed status banner when idle", () => {
    const html = renderToStaticMarkup(<LabBanner state={{ kind: "idle" }} t={tEn} />);
    expect(html).toContain('role="status"');
    expect(html).toContain(LAB_STATUS_COPY.idle.title);
  });

  it("shows the themed success banner with a link to the creature", () => {
    const html = renderToStaticMarkup(
      <LabBanner state={{ kind: "success", href: "/creatures/x-1" }} t={tEn} />,
    );
    expect(html).toContain('role="status"');
    expect(html).toContain(esc(LAB_STATUS_COPY.success.title));
    expect(html).toContain('href="/creatures/x-1"');
    expect(html).not.toContain('role="alert"');
  });

  it("shows Stitching… with a Cancel button while pending", () => {
    const html = renderToStaticMarkup(
      <LabBanner state={{ kind: "pending" }} onCancel={noop} t={tEn} />,
    );
    expect(html).toContain('role="status"');
    expect(html).toContain("Stitching…");
    expect(html).toContain('type="button"');
    expect(html).toContain(">Cancel</button>");
  });
});

// Requirement 7.5: banner colour pairs meet 4.5:1, from the values in globals.css.
describe("LabBanner contrast", () => {
  const css = readFileSync(join(process.cwd(), "app", "globals.css"), "utf8");
  const v = (name: string) => {
    const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
    if (!m) throw new Error(`missing --${name}`);
    return m[1];
  };
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  const pairs: [string, string][] = [
    ["info", "info-bg"],
    ["fg", "info-bg"],
    ["success", "success-bg"],
    ["fg", "success-bg"],
    ["orange", "warn-bg"],
    ["fg", "warn-bg"],
    ["danger", "surface"],
    ["fg", "surface"],
    ["on-accent", "acid"],
  ];
  for (const [fg, bg] of pairs) {
    it(`--${fg} on --${bg} is at least 4.5:1`, () => {
      expect(ratio(v(fg), v(bg))).toBeGreaterThanOrEqual(4.5);
    });
  }
});
