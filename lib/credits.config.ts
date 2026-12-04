// Single source for the credits widget text and URLs. No other file may
// hard-code these links.
// Words are in messages/*.json (credits.*), so they follow the language.
import type { MessageKey } from "./i18n/format";

export const credits = {
  author: { name: "javitech.co", url: "https://javitech.co" },
  links: [
    {
      id: "linkedin",
      label: "LinkedIn",
      url: "https://www.linkedin.com/in/javierperezp",
    },
    {
      id: "builder",
      label: "AWS Builder Center",
      url: "https://builder.aws.com/community/@javitech",
    },
    {
      id: "github",
      label: "GitHub",
      url: "https://github.com/dvst/FrankenCampus",
    },
  ],
  animationIntervalMs: 60_000,
  animationDurationMs: 2_000,
} as const;

export type CelebrationKind = "alive" | "approved" | "saved";
export type CreditLinkId = (typeof credits.links)[number]["id"];

// Which config link each celebration points to.
export const celebrationContent: Record<
  CelebrationKind,
  { textKey: MessageKey; linkId: CreditLinkId; linkLabelKey: MessageKey }
> = {
  alive: { textKey: "credits.alive.text", linkId: "github", linkLabelKey: "credits.alive.link" },
  approved: {
    textKey: "credits.approved.text",
    linkId: "builder",
    linkLabelKey: "credits.approved.link",
  },
  saved: { textKey: "credits.saved.text", linkId: "github", linkLabelKey: "credits.saved.link" },
};

export function linkUrl(id: CreditLinkId): string {
  return credits.links.find((l) => l.id === id)!.url;
}
