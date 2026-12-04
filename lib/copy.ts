// Icons, tones and label helpers of the user-facing microcopy (requirement
// 7.3, 7.6). The words themselves live in messages/en.json and
// messages/es.json (Phase 8, requirement 5): this module keeps what is the
// same in every language (emoji, banner tones, stage order) and the helpers
// that build a sentence from several messages, which take the active t().
// Keep it free of React and Next.js imports, and of the dictionaries: Server
// Components, Client Components, route handlers and tests all use it.
import { joinList, type MessageKey, type Translate } from "./i18n/format";
import type { CreatureStatus } from "./types";

// Emoji of the themed state messages. Icon plus title carry the meaning
// (StateMessage), so no state relies on colour alone.
export const ICONS = {
  notFound: "🪦",
  error: "🪦",
  creatureNotFound: "🧟",
  emptyDegrees: "🧟",
  emptyFeed: "⚗️",
  emptyAssociation: "🧪",
  authorCreatures: "🕸️",
  emptyFilter: "🕸",
  notAuthor: "🔑",
  bye: "👋",
  resetDone: "🧪",
  student: "🎓",
  author: "🧵",
} as const;

// Status stepper (requirement 5). One entry per stage, in order. The database
// status values (creatures.status check constraint) map 1:1 to these stages.
// The label and the one-line tooltip are `status.<status>.label|tooltip`.
export const STATUS_STEPS = [
  { status: "proposed", icon: "💡" },
  { status: "voted", icon: "🗳️" },
  { status: "stitching", icon: "🧵" },
  { status: "alive", icon: "⚡" },
] as const satisfies readonly { status: CreatureStatus; icon: string }[];

// Lab banner (requirement 6.5, 6.11). One entry per typed error code
// (`lab.errors.<code>`) and per status banner (`lab.states.<kind>`). `tone`
// picks the colours and the ARIA role (error and warning are alerts, info and
// success are polite status messages).
export type BannerTone = "info" | "success" | "warning" | "error";

type BannerStyle = { icon: string; tone: BannerTone };

export const LAB_ERROR_BANNERS = {
  model_unavailable: { icon: "🔌", tone: "error" },
  rate_limited: { icon: "⏳", tone: "warning" },
  invalid_output: { icon: "🧟", tone: "error" },
  input_rejected: { icon: "🚫", tone: "warning" },
  limit_reached: { icon: "🌙", tone: "warning" },
} as const satisfies Record<string, BannerStyle>;

export const LAB_STATUS_BANNERS = {
  idle: { icon: "🧪", tone: "info" },
  pending: { icon: "🧵", tone: "info" },
  success: { icon: "⚡", tone: "success" },
  cancelled: { icon: "🕯️", tone: "info" },
  network: { icon: "🪦", tone: "error" },
  failed: { icon: "🪦", tone: "error" },
} as const satisfies Record<string, BannerStyle>;

// Comment tags (Phase 7, requirement 4): icon plus text (`comments.tags.*`).
export const COMMENT_TAG_ICONS = {
  like: "👍",
  dislike: "👎",
  idea: "💡",
} as const;

// Answers in the decision box (Phase 8, requirement 8): icon plus text
// (`decision.accepted|declined|pending`).
export const DECISION_STATE_ICONS = {
  accepted: "✅",
  declined: "✖️",
  pending: "⏳",
} as const;

/**
 * Accessible name of the stitching display shown while the lab generates
 * (requirement 8.4): the "Stitching…" wink plus the selected associations.
 */
export function stitchingLabel(names: readonly string[], t: Translate): string {
  const list = names.map((n) => n.trim()).filter(Boolean);
  const wink = t("lab.winks.stitching");
  if (list.length === 0) return wink;
  return t(list.length === 1 ? "lab.stitchingOne" : "lab.stitchingMany", {
    wink,
    names: joinList(t, list),
  });
}

/** Accessible name of a pick button: the visible text first, then the title. */
export function pickButtonLabel(title: string, busy: boolean, t: Translate): string {
  return t("lab.pick.buttonLabel", {
    action: t(busy ? "lab.pick.picking" : "lab.pick.pick"),
    title,
  });
}

/** "Accept for GHOUL" / "Decline for GHOUL": the button's accessible name. */
export function decisionButtonLabel(
  decision: "accepted" | "declined",
  associationName: string,
  t: Translate,
): string {
  return t(decision === "accepted" ? "decision.acceptFor" : "decision.declineFor", {
    name: associationName,
  });
}

/** Live-region text after an answer: "GHOUL accepted. Status now: Stitching." */
export function decisionAnnouncement(
  associationName: string,
  decision: "accepted" | "declined",
  statusLabel: string,
  t: Translate,
): string {
  const key: MessageKey =
    decision === "accepted" ? "decision.announceAccepted" : "decision.announceDeclined";
  return t(key, { name: associationName, status: statusLabel });
}
