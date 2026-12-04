import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AuthorPanelSkeleton,
  CreatureDetailSkeleton,
  FeedSkeleton,
  InlineSkeleton,
} from "./Skeleton";
import en from "../../messages/en.json";
import { tEn } from "./test-i18n";

const LOADING_COPY = en.loading;

// Requirement 1.8: loading states are skeletons, announced to screen readers
// by one hidden label, with the decorative blocks hidden from them.

function visibleText(html: string): string {
  // Drop the hidden label, then every tag; what is left would be visible text.
  return html
    .replace(/<span[^>]*role="status"[^>]*>[^<]*<\/span>/g, "")
    .replace(/<[^>]+>/g, "")
    .trim();
}

describe("Skeleton regions", () => {
  const cases = [
    ["FeedSkeleton", <FeedSkeleton key="f" t={tEn} />, LOADING_COPY.feed],
    ["CreatureDetailSkeleton", <CreatureDetailSkeleton key="c" t={tEn} />, LOADING_COPY.creature],
    ["AuthorPanelSkeleton", <AuthorPanelSkeleton key="a" t={tEn} />, LOADING_COPY.panel],
  ] as const;

  for (const [name, element, label] of cases) {
    it(`${name} is busy, labelled once and shows no plain text`, () => {
      const html = renderToStaticMarkup(element);
      expect(html.startsWith('<div class=')).toBe(true);
      expect(html).toContain('aria-busy="true"');
      expect(html).toContain(`role="status">${label}</span>`);
      expect(html.split(label)).toHaveLength(2);
      expect(html).toContain('<div aria-hidden="true">');
      expect(visibleText(html)).toBe("");
    });
  }

  it("FeedSkeleton renders the requested number of cards", () => {
    const html = renderToStaticMarkup(<FeedSkeleton count={5} t={tEn} />);
    expect(html.match(/<li /g)).toHaveLength(5);
  });
});

describe("InlineSkeleton", () => {
  it("keeps the label for screen readers and hides the bar", () => {
    const html = renderToStaticMarkup(
      <InlineSkeleton label="Checking your remaining attempts…" width="9em" />,
    );
    expect(html).toContain("Checking your remaining attempts…");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("--sk-w:9em");
  });
});
