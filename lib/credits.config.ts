// Single source for the credits widget text and URLs. No other file may
// hard-code these links.
export const credits = {
  signature: "Designed, developed and directed by",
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
  { text: string; linkId: CreditLinkId; linkLabel: string }
> = {
  alive: {
    text: "It's alive! If you enjoy FrankenCampus, a star helps.",
    linkId: "github",
    linkLabel: "Star on GitHub",
  },
  approved: {
    text: "Approved and ready to be built. Follow the build story.",
    linkId: "builder",
    linkLabel: "AWS Builder Center",
  },
  saved: {
    text: "Creature saved. If you like it, a star helps.",
    linkId: "github",
    linkLabel: "Star on GitHub",
  },
};

export function linkUrl(id: CreditLinkId): string {
  return credits.links.find((l) => l.id === id)!.url;
}
