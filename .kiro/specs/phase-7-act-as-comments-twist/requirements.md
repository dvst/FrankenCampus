# Requirements Document

## Phase 7 (Act as, association profiles, page transitions, creative twist, comments, pairs)

## Introduction

This spec **replaces** the earlier `phase-7-themes-picker-pairs` package (do not apply both). Build on Phase 6 as it is in `main`.

The goal of the hackathon demo is to show the core idea, **stitching student associations with student ideas**, not to run a full identity system. So real sign-in, invite codes and admin approval step back: anyone can switch role with an **Act as** selector and try every part of the app in one minute. The server still enforces every permission for the role the visitor chose.

Priority (cut from the bottom): 1 Act as, 2 creative twist and pairs, 3 comments, 4 association profiles, 5 pickers and author grid, 6 page transitions, 7 themes.

Do not break guardrails, RLS, limits, demo mode or the Bedrock lab. No real association names, no secrets in the repo.

## Glossary
- **Act as**: the visible selector to choose a role: Student, or Author of one association.
- **Pair**: the 2 associations of a creature.
- **Twist**: the creative angle the lab adds, combining both associations, the degree and the idea.
- **Next step**: a highlighted comment posted by an author of one of the pair's associations.

## Requirements

### Requirement 1: Act as (role switcher)
**User Story:** As a judge or visitor, I want to switch roles instantly, so I can see the whole flow without creating accounts.

#### Acceptance Criteria
1. THE top bar SHALL show an "Act as" selector with: Student, and "Author · <association>" for each of the 15 associations. On mobile it SHALL live inside the menu.
2. WHEN the visitor picks a role, THE server SHALL store it for that visitor's anonymous session and re-render the page; no email, password or invite code SHALL be needed.
3. THE role SHALL be enforced on the server for every action: only an author of association X can accept, decline or post next steps for X; a student cannot reach author actions even by calling them directly.
4. THE visitor's votes and comments SHALL keep the same anonymous identity when switching roles.
5. A "Reset my demo identity" option SHALL sign out the anonymous session and start a fresh one, with a short explanation that votes and comments stay with the old identity.
6. THE previous author sign-in and invite-code flow SHALL be hidden from the UI (kept in code behind `ENABLE_ACCOUNTS=false`, default false), and the author page SHALL no longer ask for a code.
7. A one-line banner on first visit SHALL say: "Demo: switch roles with Act as at the top."

### Requirement 2: Creatures with exactly two associations
**User Story:** As a student, I want each creature to combine exactly two associations, so that the pairing is clear and easy to review.

#### Acceptance Criteria
1. THE lab SHALL require exactly 2 associations; the server SHALL reject any other count or duplicates (`input_rejected`).
2. Existing creatures with 3 associations SHALL still display, rendered as pairs according to criterion 5; seed and demo creatures SHALL be converted to pairs.
3. THE vote threshold to reach Voted SHALL be **2**.
4. THE drawing and the stitching animation SHALL use the 2 association colours and badges.
5. WHEN a legacy creature has 3 associations, THE drawing and the stitching animation SHALL render only the first two associations' colours and badges, the same as for new creatures.

### Requirement 3: Creative twist in the lab
**User Story:** As a student, I want the lab to turn my idea into something better than what I typed.

#### Acceptance Criteria
1. THE lab prompt SHALL ask the model to combine, in this order of weight: the student's idea, the degree and its topics, and **what each association is good at** (`brings`, `activities` and `about` from `data/associations.json`).
2. THE model SHALL NOT just restate the idea: the output SHALL include a `twist` (≤ 200 chars) that names an unexpected angle only this pair could deliver, and a `fromYourIdea` (≤ 160 chars) that says what was kept from the student's idea.
3. THE output schema SHALL be: `rejected`, `reason`, `title` (≤ 60), `format`, `topic` (≤ 120), `summary` (≤ 400), `twist`, `fromYourIdea`, `contributions` (exactly 2, one per selected association, `role` ≤ 160).
4. THE server SHALL reject outputs whose `contributions` ids differ from the selection, or whose `title` or `summary` repeats more than 80% of the student's idea words (`invalid_output`, then retry, then fallback model).
5. THE detail page SHALL show the twist in a highlighted "The twist" box, "From your idea", and the two contributions next to their badges.
6. THE demo vault (no model) SHALL also produce a twist from a template per pair of categories, so demo creatures do not look like copies of the idea.
7. Temperature MAY rise to 0.7 for this call; `max_tokens` SHALL stay ≤ 800 and all guardrails stay.
8. THE demo vault SHALL apply differentiation logic beyond the category-pair twist template, so that the title, summary, topic and contributions of a demo creature are not copies of the student's idea and are not identical to those of another demo creature with the same category pair.

### Requirement 4: Comments
**User Story:** As a student, I want to say what I like and what I don't, and as an author I want to post the next steps.

#### Acceptance Criteria
1. EVERY creature detail page SHALL have a comments section below the contributions.
2. A comment SHALL have a body (3 to 500 characters) and an optional tag: 👍 "I like", 👎 "I don't like", 💡 "Idea".
3. Comments SHALL pass the same word filter as the lab, and SHALL be limited to 5 per visitor per 10 minutes.
4. EACH comment SHALL show a fun, stable alias generated from the visitor id (e.g. "Sleepy Ghoul #42"), the tag and a relative time; never an email.
5. WHEN the visitor acts as an author of one of the pair's associations, THE form SHALL offer "Post as next step"; next steps SHALL show the association badge, a highlighted style and SHALL be pinned above other comments, newest first.
6. AN author of one of the pair's associations SHALL be able to hide any comment on that creature; hidden comments SHALL disappear for everyone.
7. THE creature cards SHALL show the comment count, and the detail page a small summary ("5 like · 2 don't · 1 idea").
8. Comments SHALL be stored with RLS: anyone can read visible comments; a visitor can insert only their own; next steps and hiding only through a server-checked function.

### Requirement 5: Association profiles
**User Story:** As a student, I want to understand what each association does before I pick it.

#### Acceptance Criteria
1. `data/associations.json` (provided) SHALL be the source, now with `about`, `activities` (3 items), `members` and `brings`.
2. A page `/associations` SHALL list all associations as cards (badge, name, tagline, `about`).
3. A page `/associations/[id]` SHALL show the full profile (about, what we do, who joins, what we bring to creatures) and that association's creatures.
4. THE lab picker cards SHALL show the tagline and a "More" tooltip or popover with `about` and `brings`.
5. THE association badge tooltip SHALL show name and tagline everywhere.

### Requirement 6: Pickers and author grid
**User Story:** As a student or author, I want clear card-based pickers and a compact author grid, so that I can choose and answer quickly.

#### Acceptance Criteria
1. Degrees and associations in the lab SHALL be grids of selectable cards (check icon and outline, not colour alone), keyboard operable, max 2 associations, filter when more than 8, and a pair summary ("AM + GHOUL") above the submit button.
2. THE author page SHALL show creatures as a grid of narrow cards (260 to 340 px) with status filter chips and a "To answer" filter selected by default.

### Requirement 7: HTML5 page transitions
**User Story:** As a visitor, I want smooth page transitions, so that navigation feels polished without slowing down.

#### Acceptance Criteria
1. Navigations SHALL use the View Transitions API: a short fade and slide of the main content (≤ 250 ms) while the top bar stays still.
2. A creature's drawing SHALL morph between card and detail page (shared `view-transition-name`).
3. WHERE the browser does not support it, or `prefers-reduced-motion` is set, navigation SHALL be normal.
4. Navigation SHALL NOT become slower than the Phase 6 timings.

### Requirement 8: Themes
**User Story:** As a visitor, I want to pick a visual theme, so that the app is comfortable and fun to use.

#### Acceptance Criteria
1. THE app SHALL offer 9 themes (Ghost Mist light, Lab Night default, Pumpkin, Dracula, Slime, Blood Moon, Candy Corn, Midnight Bat, Mummy) through `data-theme`, picked in the menu, saved in localStorage (try/catch), applied before first paint, first visit following `prefers-color-scheme`.
2. `node scripts/check-contrast.mjs` (provided) SHALL pass.

### Requirement 9: QA
**User Story:** As a maintainer, I want a QA pass on the deployed app, so that known problems are fixed or documented before the deadline.

#### Acceptance Criteria
1. `docs/qa-phase7.md` (provided) SHALL be run on the deployed URL and every item ticked or logged in `docs/known-issues.md`.

## Out of scope
- Real accounts, email sign-in and admin approval (hidden behind `ENABLE_ACCOUNTS`).
- AI-generated images, more than 2 associations per creature.
