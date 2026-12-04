# Tasks: Phase 7

Start only after Phase 6 tasks 1 to 6 pass. After each top-level task: `npm run build`, commit, mark. If a task needs a terminal command you cannot run, say so in the chat.

- [x] 1. Pair rule and descriptions
  - [x] 1.1 Enforce exactly 2 associations in schema, server action and DB. _Req 1.1–1.3_
  - [x] 1.2 Add `topic`, `description`, `contributions` (migration), lab prompt and zod output schema with the contributions check. _Req 2.1–2.3, 2.5–2.7_
  - [x] 1.2a Require a non-empty topic in the input schema and server action; reject with `input_rejected` before any model call. _Req 2.1, 2.8_
  - [x] 1.3 Show topic, description and the two contributions on card and detail. _Req 2.4_
  - [x] 1.3a Add `isLegacy` and `LegacyBadge`; show it on card, detail, author grid and lists; note legacy creatures in the migration notes. _Req 1.6–1.8_
  - [x] 1.4 Regenerate demo creatures as pairs with the new fields. _Req 1.4, 2.6_
  - [x] 1.5 Adapt creature drawing and stitching animation to 2 badges. _Req 1.5_
  - [x] 1.6 Unit tests for schema and pair validation, empty or missing topic rejection, and legacy badge rendering in card, detail and author grid. _Req 1.2, 1.8, 2.8_
- [x] 2. Log out: `signOut` action, TopBar entry, anonymous explanation, confirmation message. _Req 4_
- [x] 3. Pickers
  - [x] 3.1 `AssociationPicker` (cards, max 2, filter, keyboard) and `PairSummary`. _Req 3.1, 3.2, 3.4–3.6_
  - [x] 3.2 `DegreePicker` as chips or cards. _Req 3.3_
- [x] 4. Author page grid with status chips, skeletons and empty state. _Req 5_
- [x] 5. Checkpoint: build, deploy preview, run QA items for tasks 1 to 4 in `docs/qa-phase7.md`.
- [x] 6. Themes
  - [x] 6.1 `styles/themes.css` with the 9 themes and `lib/themes.ts`. _Req 6.1_
  - [x] 6.2 Pre-paint script, `prefers-color-scheme` default, `ThemePicker` in the menu with try/catch storage. _Req 6.3–6.5_
  - [x] 6.3 `scripts/check-contrast.mjs`; fix palettes until it passes. _Req 6.2_
  - [x] 6.4 Move creature SVGs, badges, tour, credits widget and banners to theme variables; visual check in every theme. _Req 6.6, 6.7_
- [x] 7. Page transitions
  - [x] 7.1 Enable the supported View Transitions approach, fixed top bar, fallback and feature detection. _Req 7.1, 7.2, 7.4_
  - [x] 7.2 Shared creature drawing between card and detail; reduced-motion off switch. _Req 7.3, 7.5_
  - [x] 7.3 Re-measure navigation timings; revert if slower. _Req 7.6_
- [x] 8. QA: write and run `docs/qa-phase7.md`; log failures in `docs/known-issues.md`. _Req 8_

## Cut order if short on time
Drop first: 7.2 (shared morph), then 7 (transitions), then 6.1 themes beyond Ghost Mist, Lab Night, Pumpkin, Dracula, Slime.
Never cut: 1, 2, 3, 4.
Freeze all changes Friday at 18:00 Spain.
