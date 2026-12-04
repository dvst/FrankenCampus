# Requirements: Phase 7 (themes, transitions, pickers, logout, author grid, creature pairs)

## Introduction

Phase 7 builds on Phase 6 (do not start before tasks 1 to 6 of Phase 6 are done). Submission deadline: Friday, December 4, 23:00 Spain; freeze at 18:00. Do not break guardrails, RLS, limits, demo mode or the Bedrock lab.

**Rule change that overrides Phase 6:** every creature combines **exactly 2 associations**. Where Phase 6 says "selected associations", read "the 2 selected associations".

Priority (cut from the bottom): 1 two-association rule and creature description, 2 logout, 3 association and degree pickers, 4 author grid, 5 themes, 6 page transitions.

## Glossary
- **Pair**: the 2 associations of a creature.
- **Theme**: a set of colour variables applied through `data-theme` on `<html>`.

## Requirements

### Requirement 1: Creatures made of exactly 2 associations
**User Story:** As a student, I want to combine two associations, so the idea stays simple and focused.

#### Acceptance Criteria
1. THE lab SHALL require exactly 2 associations; the submit button SHALL stay disabled until 2 are chosen, and choosing a third SHALL be prevented with a short hint.
2. THE server SHALL reject any request whose `associationIds` length is not 2 or contains duplicates (`input_rejected`), regardless of the UI.
3. THE schema (lab output and database) SHALL accept exactly 2 association ids for new creatures.
4. THE demo creatures SHALL be regenerated as pairs.
5. THE creature drawing and the stitching animation SHALL use the 2 association colours and badges.
6. THE app SHALL still display every existing creature whose association count is not 2 (legacy creature) with no data loss.
7. THE migration notes SHALL list legacy creatures as "legacy".
8. WHEN a legacy creature is displayed on any surface (the creature card, the detail page, the author grid or any list), THE app SHALL show a visible "legacy" marker on it, with no surface exempt.

### Requirement 2: Creature description with a role for each association
**User Story:** As a student, I want the creature to explain the topic I asked for and what each association brings.

#### Acceptance Criteria
1. THE lab input SHALL include a non-empty student's requested topic (`topic_included`): free text, max 280 characters, delimited in the prompt, offensive-word filter as in Phase 6.
2. THE model output SHALL follow a strict JSON schema: `rejected`, `name`, `topic` (a proposed topic related to the request, ≤ 120 chars), `description` (≤ 400 chars), `associationIds` (the 2 selected), and `contributions` with one entry per association (`associationId`, `role`, ≤ 160 chars, describing how that association's members take part).
3. THE `contributions` ids SHALL equal the 2 selected ids; otherwise the output is `invalid_output` (retry, then fallback model).
4. THE detail page and creature card SHALL show topic, description and the two contributions, each next to its association badge.
5. THE contributions SHALL refer only to the association's fictional description and category in `data/associations.json`; no real names, no invented people.
6. THE database SHALL store the new fields (migration) and the demo creatures SHALL include them.
7. THE `max_tokens` limit SHALL remain ≤ 800 and temperature ≤ 0.4.
8. IF a lab request has an empty or missing topic, THEN THE server SHALL reject it with `input_rejected` before any model call, regardless of the UI.

### Requirement 3: Association and degree pickers
**User Story:** As a student, I want to pick from tidy boxes, not a long list.

#### Acceptance Criteria
1. THE association list in /lab SHALL be a responsive grid of selectable cards (badge with initials and colour, name, tagline), 2 columns on mobile and 3 to 5 on desktop.
2. A selected card SHALL show a check icon and a stronger outline (not colour alone); at most 2 can be selected, and the other cards SHALL look disabled with a tooltip once 2 are chosen.
3. THE degrees SHALL use the same card or chip grid, with single selection.
4. THE pickers SHALL be keyboard operable (radio group for degrees, checkbox group for associations), with visible focus and `aria-checked`.
5. THE selected pair SHALL be summarised above the submit button ("AM + GHOUL").
6. THE pickers SHALL include a filter by name or category when there are more than 8 items.

### Requirement 4: Log out
**User Story:** As a user, I want to sign out.

#### Acceptance Criteria
1. THE top bar (or its menu on mobile) SHALL show "Log out" for any user who has a session beyond the plain anonymous one, and SHALL show "Sign in" otherwise.
2. WHEN the user logs out, THE app SHALL end the Supabase session, clear role and tour state shown in the UI, and return to the home page with a confirmation message.
3. WHERE the session is anonymous, "Log out" SHALL explain that the anonymous votes stay with that browser, and create a fresh anonymous session on the next action.
4. THE logout SHALL be a server action, and revalidate the role badge and cached lists.

### Requirement 5: Author page grid
**User Story:** As an author, I want to scan creatures quickly.

#### Acceptance Criteria
1. THE author page SHALL show creatures as a responsive grid of narrow cards (min 260 px, max 340 px), 1 column on 360 px.
2. EACH card SHALL show the drawing, name, topic, the pair badges, the status stepper (compact) and the main action.
3. THE page SHALL keep its filters (by status) as chips above the grid and show a themed empty state.
4. THE grid SHALL use skeletons while loading and SHALL not cause layout shift.

### Requirement 6: Themes
**User Story:** As a visitor, I want to choose a look that fits my taste.

#### Acceptance Criteria
1. THE app SHALL offer these themes, all as CSS variables under `[data-theme="…"]`: **Ghost Mist** (light), **Lab Night** (dark, default), **Pumpkin** (orange), **Dracula** (purple and green), **Slime** (toxic green on black), **Blood Moon** (crimson), **Candy Corn** (yellow, orange, cream), **Midnight Bat** (navy and indigo), **Mummy** (parchment, light).
2. EVERY theme SHALL keep text contrast ≥ 4.5:1 and the comic outline and offset shadow.
3. A theme picker (swatch buttons) SHALL live in the top bar menu; the choice SHALL be saved in localStorage inside try/catch.
4. THE first visit SHALL follow `prefers-color-scheme` (Ghost Mist if light, Lab Night if dark).
5. THE chosen theme SHALL be applied before first paint (inline script setting `data-theme`) to avoid a flash.
6. THE creature SVGs, badges and the stitching animation SHALL use theme variables for outlines and backgrounds, and association colours SHALL stay readable on every theme.
7. THE tour, the credits widget and the banners SHALL render correctly in all themes.

### Requirement 7: HTML5 page transitions
**User Story:** As a visitor, I want smooth transitions between pages.

#### Acceptance Criteria
1. THE app SHALL use the View Transitions API on navigation (Next.js `viewTransition` support with React `<ViewTransition>`), with a short fade or slide (≤ 250 ms).
2. THE top bar SHALL stay fixed (own `view-transition-name`) while the content transitions.
3. A creature card and its detail page SHALL share a `view-transition-name` on the drawing so it morphs between list and detail.
4. WHERE the browser does not support the API, THE app SHALL navigate normally with no error.
5. WHEN `prefers-reduced-motion` is set, THE transitions SHALL be disabled.
6. IF any navigation's measured time exceeds its Phase 6 baseline in `docs/perf-notes.md` by any amount (even 1 ms), THEN THE app SHALL treat it as a violation of this requirement, and THE transitions SHALL NOT delay the content.

### Requirement 8: QA
1. THE checklist `docs/qa-checklist.md` SHALL gain the Phase 7 items in `docs/qa-phase7.md`, each verified before submission.

## Out of scope
- More than 2 associations per creature.
- AI-generated images.
- Real association names or any secret in the repository.
