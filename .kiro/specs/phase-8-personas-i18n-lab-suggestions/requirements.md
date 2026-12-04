# Requirements Document

**Feature:** Phase 8 (degree identity, lean top bar, living creatures, English/Spanish, personas, lab suggestions, association profiles)

## Introduction

Builds on Phase 7 as it is in `main` (Act as, comments, twist, themes, transitions). Do not break guardrails, RLS, limits, demo mode or the Bedrock lab. No real association names, no secrets.

Priority (cut from the bottom): 1 lab suggestions and limits, 2 personas (Act as students per degree, comment identity), 3 stitching actions on the detail page, 4 English/Spanish, 5 living creatures, 6 lean top bar and theme picker fix, 7 degree identity, 8 association search, 9 association profile page.

## Glossary
- **Persona**: the role chosen in Act as: a student of one degree, or an author of one association.
- **Suggestion**: one of the 3 versions the lab proposes, each with a different pair of associations.

## Requirements

### Requirement 1: Degree identity

**User Story:** As a visitor, I want each degree to have a recognizable icon, colour and code, so that I can tell degrees apart at a glance.

#### Acceptance Criteria

1. EVERY degree SHALL have an icon, a colour and a 2-letter code (`data/degrees-meta.json`, provided), plus a Spanish name.
2. THE degree SHALL appear as a coloured chip with icon wherever a degree is shown: creature cards, detail page, filters, lab, persona selector.
3. THE colours SHALL keep text contrast ≥ 4.5:1 in every theme (text on the chip uses dark ink).

### Requirement 2: Theme picker closes on selection

**User Story:** As a visitor, I want the theme picker to close after I choose a theme, so that I can keep browsing without extra clicks.

#### Acceptance Criteria

1. WHEN the visitor selects a theme, THE picker SHALL apply it, close, and return focus to its button.
2. Escape and a click outside SHALL also close it.

### Requirement 3: Lean top bar

**User Story:** As a visitor, I want a single slim top bar with my persona and a menu, so that I can navigate quickly on desktop and mobile.

#### Acceptance Criteria

1. THE top bar SHALL be one row, at most 56 px tall on desktop and mobile.
2. IT SHALL contain, left to right: logo; main links (Creatures, Lab, Associations, and My association when acting as an author); the persona pill; one menu button.
3. THE persona pill SHALL replace the separate role badge: icon, short name and role ("Alex · CE student", "GHOUL author"); it opens the Act as list.
4. THE menu SHALL hold: theme, language, take the tour, reset my demo identity.
5. THE first-visit demo banner SHALL become a dismissible toast, not a permanent bar.
6. ON mobile, links move into the menu; the logo, the persona pill (icon only) and the menu button stay.

### Requirement 4: Living creatures

**User Story:** As a visitor, I want creatures to look alive or stitching through animation, so that I can see their status at a glance.

#### Acceptance Criteria

1. WHEN a creature is **Alive**, ITS drawing SHALL move slightly in a loop: a gentle breathing bob, an occasional blink and a small wiggle of the accessories, with a per-creature offset so a grid does not move in sync.
2. WHEN a creature is **Stitching**, ITS drawing SHALL show a stitching animation: a needle travelling along the seam, stitches being drawn one by one, and an occasional spark.
3. Proposed and Voted creatures SHALL stay still (Proposed slightly desaturated), so life is visible at a glance.
4. WITH `prefers-reduced-motion`, no animation SHALL run; Alive keeps a static glow and Stitching a static needle, so the state is still clear.
5. Animations SHALL use CSS transforms and opacity only, and pause when off screen.

### Requirement 5: English and Spanish

**User Story:** As a visitor, I want to use the whole app in English or Spanish, so that I can read it in my own language.

#### Acceptance Criteria

1. THE whole app SHALL be available in English and Spanish: interface, microcopy, errors, tooltips, tour, credits, association profiles, degrees, seed and demo creatures.
2. THE language SHALL come from a saved choice, then from the browser language, defaulting to English; a switcher (EN / ES) SHALL live in the menu; routes stay the same.
3. LAB creatures SHALL be stored in both languages: the chosen suggestion is translated to the other language right after it is picked (same lab attempt).
4. COMMENTS stay in the language they were written in.
5. THE `<html lang>` attribute and page metadata SHALL follow the active language.
6. A test SHALL fail when a key exists in one dictionary and not in the other.

### Requirement 6: Personas in Act as

**User Story:** As a student, I want to act as a student of any degree or as an author of any association, so that I can try the app from each point of view.

#### Acceptance Criteria

1. THE Act as list SHALL contain one student per degree (name, degree icon: "Alex · Computer Engineering") and one author per association.
2. ACTING as a student SHALL set that student's degree automatically everywhere the degree is needed (the lab does not ask for it).
3. THE persona SHALL be stored on the server for the anonymous session, like the Phase 7 role.

### Requirement 7: Comment identity

**User Story:** As a student, I want my comments to show which persona wrote them, so that readers know whether a degree or an association is speaking.

#### Acceptance Criteria

1. EACH comment SHALL record the persona that wrote it at that moment (student and degree, or author and association).
2. A student comment SHALL show the degree chip and a stable alias ("💻 CE student · Sleepy Phantom #64").
3. AN author comment SHALL show the association badge and "<Association> team"; a next step SHALL keep its highlighted style.
4. THE same visitor writing as different personas SHALL appear with different labels.
5. Existing comments without persona SHALL show as before.

### Requirement 8: Stitching actions on the creature page

**User Story:** As an author of an association, I want to accept or decline a creature directly on its page, so that I can answer without going to the author panel.

#### Acceptance Criteria

1. WHEN a creature has enough votes (Voted or Stitching) AND the visitor acts as an author of one of its two associations, THE detail page SHALL show Accept and Decline for that association, with an optional "next step" note, directly on the page.
2. AFTER the action, THE page SHALL update in place (status, stepper, animation) without sending the visitor to the author panel.
3. AUTHORS of other associations and students SHALL see the current answers of both associations but no buttons.
4. THE server SHALL re-check the persona for every action.

### Requirement 9: Lab suggestions

**User Story:** As a student, I want the lab to suggest 3 versions of my idea with different association pairs, so that I can compare them and pick the best one.

#### Acceptance Criteria

1. WHEN acting as a student, THE lab SHALL use that student's degree and SHALL NOT ask for it; a small chip shows it.
2. THE student SHALL type a topic or idea (≤ 280 chars) and press "Suggest".
3. THE lab SHALL return **3 suggestions in one model call**, each with: a different pair of associations, a more elaborate version of the topic, title, format, summary, twist and the two contributions.
4. THE 3 pairs SHALL be valid, different from each other, and chosen for fit with the idea and the degree; the server SHALL reject and retry outputs that break this.
5. THE student SHALL compare the 3 suggestions side by side and pick one, which is then published as a Proposed creature; the other two are discarded.
6. A "Choose the associations myself" option SHALL keep the Phase 7 manual flow (pick 2 → 1 version).
7. ONE press of "Suggest" (or one manual generation) SHALL count as one attempt; picking and translating SHALL not count again.
8. THE suggestions SHALL be generated in the active language.
9. THE demo vault SHALL also return 3 suggestions when the model is unavailable.
10. WHEN the student picks one of the 3 suggestions, THE lab SHALL create the creature with status Proposed and SHALL discard exactly the 2 other suggestions. IF a Suggest flow ends before the student has compared and picked one suggestion, THEN THE lab SHALL publish no creature and SHALL record no suggestion as picked.

### Requirement 10: Configurable limits

**User Story:** As a judge, I want daily attempt limits that are configurable and visible, so that I can test the lab without exhausting the shared budget.

#### Acceptance Criteria

1. THE daily attempts per student SHALL come from `LAB_DAILY_LIMIT` (default **10**); judges from `LAB_JUDGE_DAILY_LIMIT` (default 30); the campus-wide cap from `DAILY_GLOBAL_CAP` (default 200).
2. INVALID or missing values SHALL fall back to the defaults, and the lab SHALL show the remaining attempts.
3. `.env.example` and the README SHALL document the three variables.

### Requirement 11: Association search

**User Story:** As a visitor, I want to search and filter associations by interest, so that I can find the ones that fit me.

#### Acceptance Criteria

1. THE /associations page SHALL have a search box and interest chips.
2. THE search SHALL match, in both languages and ignoring accents and case: name, tagline, description, about, activities, members and brings.
3. THE interest chips SHALL group categories: Tech (aerospace, open-source, ai, computing, ai-business), Business (finance, consulting, entrepreneurship), Society and law (law, debate, journalism, talks), Culture and community (culture, international, intercultural).
4. RESULTS SHALL update as the visitor types (client side, no request), with a result count and an empty state; the query SHALL be kept in the URL (`?q=&interest=`).

### Requirement 12: Association profile page

**User Story:** As an author of an association, I want a profile page with activity and decisions, so that I can see how my association is doing and answer waiting creatures.

#### Acceptance Criteria

1. THE association page SHALL use three columns on desktop (one column on mobile, in the order profile, activity, decisions):
   - **Profile (left):** large badge, name, tagline; "Brought to life" score: % of its creatures that reached Alive, with a segmented bar; category, who joins and activities as chips; buttons "See creatures" and "Open the lab with this association".
   - **Activity (centre):** "Stitching activity" dot matrix by week for the last 8 weeks (Alive green, Stitching orange, Voted yellow, Proposed grey; 1 dot = 1 creature event), total and % change against the previous period, Week/Month toggle; below, tabs About · Creatures · Next steps, with search and status chips in Creatures.
   - **Decisions (right):** "Health": average time to answer, accepted vs declined; and, only when acting as an author of this association, "Waiting for your answer": list of Voted creatures with Accept, Decline and a next-step note.
2. THE chart SHALL have a text alternative (table or summary) for screen readers.
3. ALL numbers SHALL come from one or two aggregated queries, not one per creature.

### Requirement 13: QA

**User Story:** As a judge, I want the QA checklist run on the deployed URL, so that I can trust the app works as described.

#### Acceptance Criteria

1. `docs/qa-phase8.md` (provided) SHALL be run on the deployed URL and every item ticked or logged in `docs/known-issues.md`.
2. IF any item of `docs/qa-phase8.md` is neither ticked nor logged in `docs/known-issues.md`, THEN THE QA requirement SHALL be considered unsatisfied until every such item is ticked or logged.
