# Requirements Document

Phase 6 (speed, navigation, roles, statuses, comic style, creatures, names, resilience, QA)

## Introduction

Phase 6 polishes FrankenCampus before the Kiroween 2026 submission (Friday, December 4, 23:00 Spain; freeze at 18:00). The app must stay free and working for judges until January 29, 2027.

Priority order (cut from the bottom, see tasks.md): 1 speed, 2 association names, 3 navigation and roles, 4 status stepper, 5 lab resilience and limits, 6 comic style, 7 part-based creatures, 8 onboarding tour, 9 QA pass.

Do not break existing guardrails, RLS, limits, demo mode or the Bedrock lab (phases 1 to 5 and the credits-widget spec). Never put secrets, invite codes or real association names in the repository.

## Glossary
- **Creature**: a proposed project that combines several associations.
- **Stage**: Proposed, Voted, Stitching, Alive.
- **Author**: a user linked to an association who can approve and stitch.

## Requirements

### Requirement 1: Speed
**User Story:** As a judge, I want pages to appear immediately, so the app feels fluid.

#### Acceptance Criteria
1. WHEN any page is requested, THE app SHALL read static data (degrees, associations, copy) from JSON files in the repository, not from Supabase.
2. THE pages SHALL render their main content on the server; the HTML SHALL NOT arrive with only a "Loading…" placeholder for static data.
3. WHEN a page needs several independent Supabase queries, THE app SHALL run them in parallel (`Promise.all`).
4. THE anonymous sign-in SHALL NOT block rendering; it SHALL only be awaited before voting or creating.
5. THE creature lists SHALL be cached with a short revalidation (30 s) and revalidated by tag after vote, create and stitch.
6. THE columns used in filters and joins SHALL have indexes, added through a migration.
7. THE Vercel functions SHALL run in `iad1`, and the Supabase project SHALL be in the nearest region (East US, N. Virginia).
8. WHILE data loads, THE app SHALL show skeletons, not plain text.
9. THE app SHALL log each Supabase query with its duration and expose a `Server-Timing` header; the target is main content visible in under 1.5 s on a warm load.
10. THE baseline (before) and final (after) timings SHALL be recorded in `docs/perf-notes.md`.

### Requirement 2: Association names
**User Story:** As a student, I want association names that remind me of the real ones, so I recognise them without any trademark problem.

#### Acceptance Criteria
1. THE app SHALL load associations from `data/associations.json` (provided), replacing previous names everywhere: UI, seed, demo creatures and lab prompt.
2. NO real association name and NO real university name or acronym SHALL appear in the repository, the UI or the demo data.
3. THE badges SHALL show the `initials` field and use the association `color`.
4. THE seed and the database SHALL contain none of the previous association names (a migration script is not required to exist or run for this criterion to pass).

### Requirement 3: Navigation menu
**User Story:** As a visitor, I want a clear menu, so I always know where I am and where I can go.

#### Acceptance Criteria
1. THE app SHALL show a sticky top bar with Home, Creatures, Lab, and My association (authors only).
2. THE current section SHALL be highlighted with `aria-current="page"`, and inner pages SHALL show breadcrumbs.
3. ON mobile (360 px) THE menu SHALL collapse into an accessible menu button operable with the keyboard.
4. THE 404 and error pages SHALL keep the top bar and offer a way home.

### Requirement 4: Roles
**User Story:** As a user, I want to know what my profile can do, so I am never confused by missing buttons.

#### Acceptance Criteria
1. A role badge ("Student" or "Association author") SHALL be visible next to the menu.
2. WHEN the badge gets hover or focus, THE app SHALL show one line on what the role can do: Student, "You vote and propose creatures"; Author, "You approve and stitch your association's creatures".
3. THE actions not allowed for the current role SHALL be hidden or disabled with a tooltip explaining why.
4. THE role SHALL be decided on the server from `association_authors`; the client SHALL NOT be trusted for permissions.

### Requirement 5: Status stepper
**User Story:** As a user, I want to see where a creature is in its life, so I understand what happens next.

#### Acceptance Criteria
1. EVERY creature card and detail page SHALL show the four stages (Proposed, Voted, Stitching, Alive): past stages marked, the current one highlighted, future ones muted.
2. EACH stage SHALL have a tooltip on hover and keyboard focus with one line:
   - Proposed: "Someone had the idea; it needs votes."
   - Voted: "It reached the votes; waiting for associations."
   - Stitching: "Associations are building it."
   - Alive: "It's alive! Now a real project."
3. THE stepper SHALL always show both an icon and a text label for every stage, so that no stage is conveyed by colour alone.
4. WHEN the detail page is shown, THE detail page SHALL say what the user can do at the current stage (this text is not required on creature cards).

### Requirement 6: Lab resilience and limits
**User Story:** As a judge, I want the lab to answer or to fail kindly, so I never see a raw error.

#### Acceptance Criteria
1. THE lab SHALL call Amazon Bedrock through the Converse API (us-east-1), main model `us.amazon.nova-2-lite-v1:0`, fallback `amazon.nova-pro-v1:0`, with `max_tokens` ≤ 800 and temperature ≤ 0.4.
2. WHEN the main model fails or returns invalid JSON, THE lab SHALL retry the main model once.
3. THE lab SHALL validate a strict JSON schema, including a `rejected` boolean, and the returned `associationIds` SHALL equal the selection.
4. THE lab SHALL filter offensive words before calling the model and SHALL delimit the student text inside the prompt.
5. THE lab SHALL return typed errors (`model_unavailable`, `rate_limited`, `invalid_output`, `input_rejected`, `limit_reached`) and the UI SHALL show a themed banner for each.
6. WHEN the model is unavailable or the limit is reached, THE lab SHALL fall back to demo mode with pre-generated creatures and say so.
7. THE limits SHALL be: friends 3 per day per user; judges 30 per day when the code in `JUDGE_ACCESS_CODE` matches (compared on the server); a global cap `DAILY_GLOBAL_CAP` of 200 per day.
8. THE keys, the judge code and the cap SHALL exist only as server-side environment variables.
9. IF the main model fails or returns invalid JSON and the single retry also fails, THEN THE lab SHALL invoke the fallback model.
10. WHEN the main model returns a valid response on the first attempt or on the retry, THE lab SHALL use that response and SHALL NOT invoke the fallback model.
11. THE lab UI SHALL always show a themed banner: WHEN the lab returns one of the five typed errors, THE lab UI SHALL show the themed error banner matching that error, and WHEN the lab returns a successful response without error, THE lab UI SHALL show a themed status banner.

### Requirement 7: Comic style
**User Story:** As a visitor, I want a modern, colourful comic look with Halloween winks, not a childish one.

#### Acceptance Criteria
1. THE UI SHALL use 2 to 3 px dark outlines, solid offset shadows (no blur) and a saturated palette (acid green, orange, purple, pink) on a dark background, all as CSS variables.
2. THE titles SHALL use a display font (Bangers or Luckiest Guy through `next/font`) and the body a clean sans (Inter).
3. THE Halloween winks SHALL live in centralised microcopy: "Stitching…", "The lab is resting for today", "It's alive!", 404 "This page is in the graveyard".
4. THE motion SHALL be limited to key moments (vote bounce, alive flash) and honour `prefers-reduced-motion`.
5. THE text contrast SHALL be at least 4.5:1.
6. EVERY empty, loading, error and limit state SHALL have themed copy.

### Requirement 8: Recognisable creatures
**User Story:** As a student, I want creatures I recognise at a glance.

#### Acceptance Criteria
1. THE creatures SHALL be drawn as composed SVG parts (body, head, eyes, mouth, accessories) in comic style, replacing the pixel sprite.
2. THE parts SHALL be chosen deterministically from the creature id plus each association's `category` (aerospace: rocket or helmet, law: toga, AI: visor or antenna…) and coloured with the association colours.
3. THE same id SHALL always render the same creature, instantly and client-side; no AI image generation in this phase.
4. WHILE the lab generates, THE app SHALL show the selected association badges being "stitched" together.
5. THE SVG SHALL have `role="img"` and an `aria-label` built from the creature name.
6. WHEN reduced motion is enabled, THE stitching display SHALL show all selected association badges statically arranged in their final composed positions.

### Requirement 9: Onboarding tour
**User Story:** As a first-time visitor, I want a short, skippable guide.

#### Acceptance Criteria
1. ON the first visit THE app SHALL offer a 3 to 4 step tour per role, with tooltip bubbles anchored to real elements.
2. THE tour SHALL have Skip and "Don't show again", remember the choice in localStorage (inside try/catch) and be relaunchable from the menu ("Take the tour").
3. THE tour SHALL be operable with the keyboard and SHALL NOT block the page.
4. THE tour SHALL work when localStorage is unavailable.

### Requirement 10: Observability and availability
**User Story:** As the owner, I want to see slowness and downtime before the judges do.

#### Acceptance Criteria
1. THE app SHALL include Vercel Analytics and Speed Insights in the root layout.
2. THE repository SHALL include a GitHub Actions workflow that pings the app and makes varied Supabase reads every day, so the free project is never paused.
3. THE README SHALL explain how to read the timing logs and the Supabase Performance advisor.
4. IF the daily GitHub Actions workflow's ping or Supabase read fails, THEN THE workflow SHALL fail loudly with a failed run, without silent or best-effort swallowing of errors.

### Requirement 11: QA pass against the specs
**User Story:** As the owner, I want evidence that the app does what the specs say.

#### Acceptance Criteria
1. `docs/qa-checklist.md` SHALL list manual checks for phases 1 to 6, and every item SHALL be verified and marked before submission.
2. EACH failed item SHALL be fixed or listed in `docs/known-issues.md` with its impact.
3. `npm run build` SHALL pass and the deployed URL SHALL work in a private window.
4. A script SHALL check that no secret pattern and no forbidden name (list in `scripts/forbidden-terms.txt`, kept out of the repo for real names) appear in tracked files.
5. THE check script SHALL require `scripts/forbidden-terms.txt` to be supplied out-of-band (CI secret or local untracked file).
6. IF `scripts/forbidden-terms.txt` is missing, THEN THE check script SHALL fail with a non-zero exit code.

## Out of scope
- AI-generated creature images (see backlog).
- Changing the Bedrock models or adding Anthropic or OpenAI providers.
- Real association names, invite codes and any secret in the repository.
