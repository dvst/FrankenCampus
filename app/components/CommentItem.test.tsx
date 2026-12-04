import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// The hide button imports a Server Action; the markup tests never call it.
vi.mock("@/app/actions/comments", () => ({
  hideComment: vi.fn(),
  postComment: vi.fn(),
  postNextStep: vi.fn(),
}));

import CommentItem from "./CommentItem";
import CommentForm from "./CommentForm";
import type { CommentView } from "../../lib/comment-view";

const base: CommentView = {
  id: "11111111-1111-4111-8111-111111111111",
  alias: "Sleepy Ghoul #42",
  body: "Love the twist",
  tag: "idea",
  kind: "comment",
  associationId: null,
  createdAt: "2025-01-10T11:55:00Z",
};
const now = Date.parse("2025-01-10T12:00:00Z");
const assoc = {
  id: "ghoul",
  name: "GHOUL",
  initials: "GH",
  category: "open-source",
  color: "#39FF14",
  tagline: "t",
  description: "d",
  about: "a",
  activities: ["a", "b", "c"],
  members: "m",
  brings: "b",
};

// Requirements 4.4, 4.5, 4.6.
describe("CommentItem", () => {
  it("shows alias, text tag label and relative time", () => {
    const html = renderToStaticMarkup(
      <CommentItem comment={base} creatureId="c1" canHide={false} now={now} />,
    );
    expect(html).toContain("Sleepy Ghoul #42");
    expect(html).toContain("Idea");
    expect(html).toContain("5 minutes ago");
    expect(html).not.toContain("Hide");
    expect(html).not.toContain("Next step");
  });

  it("highlights next steps with a text label and the association badge", () => {
    const html = renderToStaticMarkup(
      <CommentItem
        comment={{ ...base, kind: "next_step", tag: null, associationId: "ghoul" }}
        creatureId="c1"
        association={assoc}
        canHide={false}
        now={now}
      />,
    );
    expect(html).toContain("Next step");
    expect(html).toContain('aria-label="GHOUL"');
    expect(html).toContain('data-kind="next_step"');
  });

  it("offers a hide button only to pair authors", () => {
    const html = renderToStaticMarkup(
      <CommentItem comment={base} creatureId="c1" canHide now={now} />,
    );
    expect(html).toContain("Hide this comment for everyone");
    expect(html).not.toContain(base.id);
  });
});

describe("CommentForm", () => {
  it("shows three text-labelled tag chips and a counter, no next-step toggle for students", () => {
    const html = renderToStaticMarkup(<CommentForm creatureId="c1" />);
    expect(html).toContain("I like");
    expect(html).toContain("I don&#x27;t like");
    expect(html).toContain("Idea");
    expect(html).toContain("0/500");
    expect(html).not.toContain("Post as next step");
  });

  it("offers Post as next step to authors of the pair", () => {
    const html = renderToStaticMarkup(
      <CommentForm
        creatureId="c1"
        nextStepAssociation={{ id: "ghoul", name: "GHOUL" }}
      />,
    );
    expect(html).toContain("Post as next step");
    expect(html).toContain("GHOUL");
  });
});
