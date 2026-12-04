// Centralised user-facing microcopy (requirement 7.3, 7.6). Every empty,
// loading, error and limit state takes its text from here, so the Halloween
// tone stays consistent. Keep this module free of React and Next.js imports:
// Server Components, Client Components, route handlers and tests all use it.

// The Halloween winks (requirement 7.3). The state copy below reuses them.
export const WINKS = {
  stitching: "Stitching…",
  labResting: "The lab is resting for today",
  alive: "It's alive!",
  graveyard: "This page is in the graveyard",
} as const;

export const NOT_FOUND_COPY = {
  icon: "🪦",
  title: WINKS.graveyard,
  body: "The page you were looking for is buried, or it never lived.",
  home: "Back to home",
} as const;

export const ERROR_COPY = {
  icon: "🪦",
  title: "The graveyard is unreachable",
  body: "We could not load this page. Check your connection and try again.",
  retry: "Retry",
  home: "Back to home",
} as const;

export const MENU_COPY = {
  button: "Menu",
} as const;

// "Act as" role switcher and its first-visit banner (Phase 7, requirement 1).
export const ACT_AS_COPY = {
  label: "Act as",
  student: "Student",
  authorPrefix: "Author · ",
  switching: "Switching…",
  banner: "Demo: switch roles with Act as at the top.",
  dismiss: "Dismiss",
} as const;

// Role badge next to the menu (requirement 4.1, 4.2). `can` is the one line
// shown in the badge tooltip.
export const ROLE_COPY = {
  student: {
    icon: "🎓",
    label: "Student",
    can: "You vote and propose creatures",
  },
  author: {
    icon: "🧵",
    label: "Association author",
    can: "You approve and stitch your association's creatures",
  },
  // Visually hidden prefix, so screen readers announce "Your role: Student".
  prefix: "Your role:",
} as const;

// Actions limited by role (requirement 4.3). `why*` is the tooltip text of
// the disabled action.
export const STITCH_ACTION_COPY = {
  label: "Approve and stitch",
  whyStudent: "Only association authors can approve and stitch creatures.",
  whyOtherAssociation:
    "Only authors of this creature's associations can approve and stitch it.",
} as const;

// Short messages for the codes returned by the stitch Server Action.
export const STITCH_ERROR_COPY = {
  invalid_input: "The stitches didn't hold, so your response wasn't saved. Try again.",
  no_session: "Sign in as an association author to respond.",
  not_author: "Only authors of this creature's associations can respond.",
  not_open: "This creature can't receive responses at this stage.",
  stitch_failed: "The stitches didn't hold, so your response wasn't saved. Try again.",
} as const;

// Status stepper (requirement 5). One entry per stage, in order. The database
// status values (creatures.status check constraint) map 1:1 to these stages.
// `tooltip` is the one line shown on hover and keyboard focus; the icon and
// the label are always both visible, so no stage relies on colour alone.
export const STATUS_STEPS = [
  {
    status: "proposed",
    icon: "💡",
    label: "Proposed",
    tooltip: "Someone had the idea; it needs votes.",
  },
  {
    status: "voted",
    icon: "🗳️",
    label: "Voted",
    tooltip: "It reached the votes; waiting for associations.",
  },
  {
    status: "stitching",
    icon: "🧵",
    label: "Stitching",
    tooltip: "Associations are building it.",
  },
  {
    status: "alive",
    icon: "⚡",
    label: "Alive",
    tooltip: "It's alive! Now a real project.",
  },
] as const;

export const STATUS_STEPPER_COPY = {
  label: "Creature status",
  // Visually hidden suffixes, so screen readers hear the state of each stage.
  done: "(done)",
  current: "(current stage)",
  upcoming: "(upcoming)",
} as const;

// "What can I do now?" on the creature detail page only (requirement 5.4).
// `student` is shown to everyone; `author` replaces it for authors of one of
// the creature's associations while it takes responses.
export const NEXT_STEP_COPY = {
  heading: "What can I do now?",
  student: {
    proposed:
      "Vote for it so it reaches the votes it needs, or propose your own creature in the Lab.",
    voted:
      "It has its votes. You can still vote to show support while the associations decide.",
    stitching:
      "Follow along while the associations build it. Your vote still shows support.",
    alive:
      "It's a real project now. Vote to cheer it on and look out for it on campus.",
  },
  author: {
    voted:
      "Your association can accept or decline it right here on this page.",
    stitching:
      "Your association can still accept or decline it here while it is built.",
  },
} as const;

// Lab banner (requirement 6.5, 6.11). The banner is always shown: one entry
// per typed error code, plus the status banners for the other lab states.
// `tone` picks the colours and the ARIA role (error and warning are alerts,
// info and success are polite status messages).
export type BannerTone = "info" | "success" | "warning" | "error";

type BannerCopy = { icon: string; title: string; body: string; tone: BannerTone };

export const LAB_ERROR_COPY = {
  model_unavailable: {
    icon: "🔌",
    title: "The lab's power is out",
    body: "Amazon Bedrock is unavailable right now, so the lab can't stitch your creature. Retry in a moment.",
    tone: "error",
  },
  rate_limited: {
    icon: "⏳",
    title: "Too many experiments at once",
    body: "The lab needs a short break. Wait a few minutes and try again.",
    tone: "warning",
  },
  invalid_output: {
    icon: "🧟",
    title: "The creature came out wrong",
    body: "The lab couldn't stitch a valid creature this time. Try again.",
    tone: "error",
  },
  input_rejected: {
    icon: "🚫",
    title: "The lab can't stitch that idea",
    body: "Please rephrase it as a respectful, educational topic.",
    tone: "warning",
  },
  limit_reached: {
    icon: "🌙",
    title: WINKS.labResting,
    body: "You've used today's attempts. The lab wakes up at midnight (Europe/Madrid).",
    tone: "warning",
  },
} as const satisfies Record<string, BannerCopy>;

export const LAB_STATUS_COPY = {
  idle: {
    icon: "🧪",
    title: "The lab is open",
    body: "Pick associations, a degree and a topic, then stitch your creature.",
    tone: "info",
  },
  pending: {
    icon: "🧵",
    title: WINKS.stitching,
    body: "The lab is stitching your creature. This can take a few seconds.",
    tone: "info",
  },
  success: {
    icon: "⚡",
    title: WINKS.alive,
    body: "Your creature is alive and waiting for votes.",
    tone: "success",
  },
  cancelled: {
    icon: "🕯️",
    title: "Experiment cancelled",
    body: "Nothing was saved to the graveyard.",
    tone: "info",
  },
  network: {
    icon: "🪦",
    title: "The graveyard is unreachable",
    body: "We could not reach the lab. Check your connection and try again.",
    tone: "error",
  },
  failed: {
    icon: "🪦",
    title: "Something went wrong in the lab",
    body: "Please try again.",
    tone: "error",
  },
} as const satisfies Record<string, BannerCopy>;

export const LAB_BANNER_ACTIONS = {
  retry: "Retry",
  cancel: "Cancel",
  see: "See your creature",
  demo: "Try demo mode",
  anotherDemo: "Show another example",
} as const;

// Demo mode (requirement 6.6): shown when the model can't answer or the limit
// is reached, always with a visible "Demo" tag.
export const DEMO_COPY = {
  tag: "Demo",
  note: "Demo mode: here is a pre-generated creature meanwhile. It is not saved.",
  label: "Example creature (demo mode, not saved)",
} as const;

// A themed state message: icon plus title carry the meaning (StateMessage).
type StateCopy = { icon: string; title: string; body: string };

// Empty states (requirement 7.6).
export const EMPTY_COPY = {
  degrees: {
    icon: "🧟",
    title: "The campus is a ghost town",
    body: "No degrees have risen yet. Check back soon.",
  },
  feed: {
    icon: "⚗️",
    title: "No creatures here yet",
    body: "This degree's lab table is empty. Be the first to stitch a creature for it.",
    propose: "Propose the first creature",
    otherDegree: "Pick another degree",
  },
  authorCreatures: {
    icon: "🕸️",
    title: "Nothing on the slab yet",
    body: "No creatures involve your associations yet. They appear here when students stitch one with you.",
  },
  // Phase 3 requirement 3.4: says the user is not an author of any association.
  notAuthor: {
    icon: "🔑",
    title: "No association linked yet",
    body: "You are not an author of any association. Link one with its invite code below.",
  },
  notifications: "No notifications yet. All quiet in the crypt.",
} as const satisfies Record<string, (StateCopy & Record<string, string>) | string>;

// Loading states (requirement 7.6). Skeleton labels are read by screen
// readers only; the `*Button` entries replace a button label while it works.
export const LOADING_COPY = {
  feed: "Digging up creatures…",
  creature: "Waking this creature…",
  panel: "Unlocking your association panel…",
  attempts: "Counting your remaining attempts…",
  lab: "Opening the lab…",
  stitchButton: WINKS.stitching,
  signInButton: "Opening the crypt…",
  linkButton: "Stitching you in…",
} as const;

// Error states outside the lab (requirement 7.6). Short, plain and themed;
// never a raw provider or database message.
export const CREATURE_NOT_FOUND_COPY = {
  icon: "🧟",
  title: "This creature escaped the lab",
  body: "It wandered off into the night, or it never existed.",
  back: "Back to creatures",
  home: "Back to home",
} as const;

export const VOTE_ERROR_COPY = {
  no_session: "The ballot box is sealed right now. Reload and try again.",
  vote_failed: "Your vote got lost in the fog. Try again.",
} as const;

export const REPORT_ERROR_COPY = {
  no_session: "The lab doesn't know you yet. Reload the page and try again.",
  not_found: "That creature has vanished. It no longer exists.",
  failed: "Your report got lost in the fog. Try again.",
} as const;

export const NOTIFICATIONS_COPY = {
  failed: "The ravens couldn't deliver your notifications. Try again later.",
} as const;

export const SIGN_IN_COPY = {
  missing: "Enter your email and password.",
  wrong: "Incorrect email or password.",
  failed: "The crypt door is stuck, so you couldn't sign in. Try again.",
} as const;

export const LINK_ASSOCIATION_COPY = {
  missingAssociation: "Choose an association.",
  missingCode: "Enter your invite code.",
  invalidCode:
    "That invite code is not valid for this association. Check the code and the association, then try again.",
  failed: "The stitches didn't hold, so the association wasn't linked. Try again.",
} as const;

// Lab details written by the server (app/api/lab/route.ts). They appear in
// the lab banner under the themed title for the code. Our own text only:
// provider messages never leave the server.
export const LAB_SERVER_COPY = {
  noSession: "The lab doesn't know you yet. Reload the page and try again.",
  clientNoSession:
    "The lab couldn't start your session. Reload the page and try again.",
  badRequest: "The lab couldn't read that request. Reload the page and try again.",
  badTopic: "Please check the topic text.",
  emptyTopic: "Write the topic you want the creature to explore, then try again.",
  badSelection: "Please check the selected associations.",
  pairRequired: "Choose exactly 2 different associations, then try again.",
  badDegree: "Please choose a degree.",
  blockedTemp:
    "Too many ideas were turned away in a short time. Please wait a few minutes and try again.",
  retry: "The lab could not stitch a valid creature this time. Please try again.",
  invalidOutput: "The lab couldn't stitch a valid creature this time. Try again.",
  throttled: "Amazon Bedrock is busy right now. Wait a minute and try again.",
  unavailable:
    "Amazon Bedrock is unavailable right now, so the lab can't stitch your creature. Retry in a moment.",
  blocked:
    "That topic includes words we can't use. Please rephrase it in a respectful, educational way.",
  rejected:
    "The lab couldn't turn that idea into a creature. Please rephrase it as a respectful, educational topic.",
  ok: "Your creature is alive and waiting for votes!",
} as const;

/** Limit state detail with the reset time (requirement 6.7, 7.6). */
export function labLimitDetail(resetAt: string): string {
  return `No more experiments today. The lab wakes up at ${resetAt}.`;
}

/**
 * Accessible name of the stitching display shown while the lab generates
 * (requirement 8.4): the "Stitching…" wink plus the selected associations.
 */
export function stitchingLabel(names: readonly string[]): string {
  const list = names.map((n) => n.trim()).filter(Boolean);
  if (list.length === 0) return WINKS.stitching;
  const joined =
    list.length === 1
      ? list[0]
      : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
  return `${WINKS.stitching} ${joined} ${list.length === 1 ? "is joining the creature" : "are being stitched together"}`;
}

// Log out / Sign in entry in the top bar (Phase 7, requirement 4).
export const AUTH_COPY = {
  logOut: "Log out",
  signIn: "Sign in",
  cancel: "Cancel",
  anonymousTitle: "Log out of this anonymous session?",
  anonymousBody:
    "Your anonymous votes stay with this browser. After you log out, a fresh anonymous session starts the next time you vote or create something.",
  anonymousConfirm: "Log out anyway",
  byeIcon: "👋",
  byeTitle: "You are logged out",
  byeBody: "See you in the lab. Votes you cast anonymously stay with this browser.",
} as const;

// "Reset my demo identity" in the top bar (Phase 7, requirement 1.5). Shown
// instead of Sign in / Log out while ENABLE_ACCOUNTS is not true.
export const RESET_IDENTITY_COPY = {
  button: "Reset my demo identity",
  title: "Start with a fresh demo identity?",
  body: "This signs out your anonymous session and starts a new one. Your votes and comments stay with the old identity, so they will no longer count as yours.",
  confirm: "Reset identity",
  doneIcon: "🧪",
  doneTitle: "Demo identity reset",
  doneBody:
    "You are a new anonymous visitor. Votes and comments you made before stay with the old identity.",
  notAuthorBody:
    "You are not acting as an author. Use Act as at the top to pick an association.",
} as const;

// Comments section on the creature detail page (Phase 7, requirement 4).
// Every tag has an icon and a text label, so none relies on colour alone.
export const COMMENTS_COPY = {
  heading: "Comments",
  empty: "No comments yet. Be the first to say what you think.",
  loadFailed: "The comments got lost in the fog. Reload the page to try again.",
  loading: "Digging up comments…",
  formLabel: "Add a comment",
  bodyLabel: "Your comment",
  bodyPlaceholder: "What do you like, what would you change?",
  tagLegend: "Tag (optional)",
  noTag: "No tag",
  submit: "Post comment",
  submitNextStep: "Post next step",
  posting: "Posting…",
  posted: "Comment posted.",
  postedNextStep: "Next step posted.",
  nextStepToggle: "Post as next step",
  nextStepHelp: "Pinned above other comments and shown with your association.",
  nextStepAs: "Posting for",
  nextStepBadge: "Next step",
  /** Phase 8 (req 7.2): "💻 CE student · Sleepy Phantom #64". */
  personaStudent: "student",
  /** Phase 8 (req 7.3): "GHOUL team". */
  personaTeam: "team",
  hide: "Hide",
  hideLabel: "Hide this comment for everyone",
  hiding: "Hiding…",
  hideFailed: "We could not hide that comment. Try again.",
  summaryPrefix: "Reactions:",
  counterSuffix: "characters",
  tooShort: "Write at least 3 characters.",
} as const;

export const COMMENT_TAG_COPY = {
  like: { icon: "👍", label: "I like" },
  dislike: { icon: "👎", label: "I don't like" },
  idea: { icon: "💡", label: "Idea" },
} as const;
// Lab idea box and "Suggest" (Phase 8, requirement 9.1 to 9.4, 9.9). One
// press of Suggest uses one attempt and returns 3 suggestions; `notAvailable`
// is shown when suggestions can't be stored yet and uses no attempt.
export const LAB_SUGGEST_COPY = {
  intro:
    "Describe your idea and press Suggest, or choose 2 associations yourself and create one creature for others to vote on.",
  degreeLabel: "Your degree",
  degreeHint: "Taken from the student you are acting as.",
  pickPersonaHint:
    "Tip: act as a student from the persona menu at the top and the lab fills in your degree.",
  ideaLabel: "Your topic or idea",
  ideaPlaceholder: "Describe what you want to practise",
  counterSuffix: "characters (required)",
  suggest: "Suggest",
  suggesting: "Suggesting…",
  suggestHelp: "The lab proposes 3 versions of your idea, each with a different pair of associations.",
  manualHeading: "Choose the associations myself",
  manualHelp: "Pick exactly 2 associations and create one creature from your idea.",
  ideaEmpty: "Write your topic or idea, then try again.",
  ideaTooLong: "Keep your idea to 280 characters or fewer.",
  ideaHasUrl: "Please remove links from your idea.",
  degreeRequired: "Choose your degree first, or act as a student.",
  noSession: "The lab doesn't know you yet. Reload the page and try again.",
  notAvailable:
    "Suggestions are not available right now. Choose the associations yourself below. This did not use an attempt.",
  rejected:
    "The lab couldn't turn that idea into suggestions. Please rephrase it as a respectful, educational topic.",
  blocked:
    "That idea includes words we can't use. Please rephrase it in a respectful, educational way.",
  limitReached: "No more experiments today. Come back after midnight (Europe/Madrid).",
  blockedTemp:
    "Too many ideas were turned away in a short time. Please wait a few minutes and try again.",
  invalidOutput: "The lab couldn't stitch 3 valid suggestions this time. Try again.",
  ready: "Your 3 suggestions are ready. Compare them and pick one.",
  readyDemo:
    "Amazon Bedrock is resting, so these 3 suggestions come from the demo vault. Compare them and pick one.",
  failed: "The lab couldn't read your idea this time. Try again.",
} as const;

// Phase 8 (req 9.5 to 9.7, 9.10): comparing the 3 suggestions and picking one.
export const LAB_PICK_COPY = {
  stitching: "Stitching 3 suggestions from your idea…",
  resultsHeading: "Your 3 suggestions",
  resultsHelp:
    "Compare them side by side and bring one to life. It is published as Proposed and the other two are discarded.",
  resultsDemoHelp:
    "Demo mode: compare them and pick one. Demo creatures are shown here and not saved.",
  pairLabel: "Pair",
  topicLabel: "Topic",
  twistLabel: "Twist",
  formatLabel: "Format",
  fromIdeaLabel: "From your idea",
  contributionsLabel: "What each association brings",
  pick: "Bring this one to life",
  picking: "Bringing it to life…",
  published: "Your creature is published as Proposed. Opening its page…",
  demoPicked:
    "Demo mode: here is the version you picked. Amazon Bedrock is resting, so it is not saved.",
  discard: "Discard and suggest again",
  discardHelp: "Suggesting again uses a new attempt. Picking one does not.",
  manualShow: "Choose the associations myself",
  manualHide: "Hide the manual lab",
  invalidInput: "That choice isn't valid. Pick one of the 3 suggestions.",
  noSession: "The lab doesn't know you yet. Reload the page and try again.",
  notFound: "We couldn't find these suggestions. Press Suggest to get new ones.",
  notOwner: "These suggestions belong to another visitor. Press Suggest to get your own.",
  expired:
    "These suggestions expired after 1 hour. Press Suggest for new ones (this uses a new attempt).",
  alreadyUsed:
    "You already picked one of these suggestions. Press Suggest for new ones (this uses a new attempt).",
  invalidSet: "These suggestions can't be published any more. Press Suggest for new ones.",
  notAvailable:
    "Picking is not available right now, so nothing was published. Choose the associations yourself instead.",
  failed: "The lab couldn't publish this creature. Nothing was saved, so you can try again.",
} as const;

/** Accessible name of a pick button: the visible text first, then the title. */
export function pickButtonLabel(title: string, busy = false): string {
  return `${busy ? LAB_PICK_COPY.picking : LAB_PICK_COPY.pick}: ${title}`;
}

// Phase 8 (req 8): Accept / Decline on the creature page (CreatureDecision).
// Every answer has an icon and a text label, so none relies on colour alone.
export const CREATURE_DECISION_COPY = {
  heading: "Association answers",
  states: {
    accepted: { icon: "✅", label: "Accepted" },
    declined: { icon: "✖️", label: "Declined" },
    pending: { icon: "⏳", label: "Waiting" },
  },
  accept: "Accept",
  decline: "Decline",
  saving: "Saving…",
  noteLabel: "Next step (optional)",
  notePlaceholder: "What happens next? e.g. Kick-off meeting on Friday",
  noteHelp: "Posted as a next step for your association when you accept.",
  othersHint:
    "Only authors of this creature's two associations can accept or decline it.",
  aliveHint: "Both associations accepted: it's alive!",
  answered: "Your answer is saved. You can still change it while the creature is being stitched.",
  noteFailed:
    "Your answer was saved, but the next step was not posted. Add it from the comments below.",
  statusNow: "Status now:",
} as const;

/** "Accept for GHOUL" / "Decline for GHOUL": the button's accessible name. */
export function decisionButtonLabel(
  decision: "accepted" | "declined",
  associationName: string,
): string {
  const verb =
    decision === "accepted" ? CREATURE_DECISION_COPY.accept : CREATURE_DECISION_COPY.decline;
  return `${verb} for ${associationName}`;
}

/** Live-region text after an answer: "GHOUL accepted. Status now: Stitching." */
export function decisionAnnouncement(
  associationName: string,
  decision: "accepted" | "declined",
  statusLabel: string,
): string {
  const verb = decision === "accepted" ? "accepted" : "declined";
  return `${associationName} ${verb}. ${CREATURE_DECISION_COPY.statusNow} ${statusLabel}.`;
}
