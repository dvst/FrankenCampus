# QA: Phase 8
Run on the deployed URL, in a private window. Tick each item. Log failures in `docs/known-issues.md`.

Run 1 (2026-12-04, task 5 checkpoint), sections "Personas and top bar", "Lab" and "Creature page" only. The `git-main` preview (`frankencampus-git-main-…vercel.app`) is behind Vercel Deployment Protection: every path answers 302 to Vercel SSO, so it could not be fetched. The checks ran instead on the public production URL https://frankencampus.vercel.app, which serves the Phase 8 code: `origin/main` = local `main` = 484c74d, and the live pages carry the persona pill, its student and author options, the "Suggest" lab copy and the association answers box. Method: plain HTTP (no browser; Playwright is not installed in the project), read-only. No Act as, comment, vote, Suggest, pick or decision was sent, so 0 lab attempts were used. Items that need a persona, a click or a person looking at the screen are left unticked and listed under "Still to verify by hand" at the end.

## Personas and top bar
- [ ] The top bar is one row (≤ 56 px) with logo, links, persona pill and menu. _Fails (task 8 not done): the live header has a "Home" link, a separate "Theme" button and a separate "Reset my demo identity" button, with no single menu. `TopBar.module.css` still wraps on mobile (`flex-wrap: wrap`, "may need a second row"). Logged in known issues._
- [x] Act as lists one student per degree and one author per association. _Live: the persona pill options served on `/` are 4 students (Diego · Business Administration, Alex · Computer Engineering, Lucía · Law, Marta · Robotics Engineering), matching the 4 degrees in `data/degrees.json`, and 15 authors, matching the 15 ids in `data/associations.json`, with none missing and none extra. The list was not opened by clicking._
- [ ] Acting as "Lucía · Law", the lab shows the Law chip and never asks for the degree. _Needs Act as (a write and a browser). Code: `resolveLabDegree` takes the degree from the persona on the server; `lib/lab-idea.test.ts` and `lib/get-persona.test.ts` pass._
- [ ] Choosing a theme closes the picker and focus returns to its button. _Fails in code (task 8, req 2 not done): `ThemePicker.tsx` `choose()` applies and stores the theme but does not call `close()`; only Escape closes it, and there is no outside-click handler. Logged in known issues._
- [ ] The demo banner is a toast that stays dismissed. _Fails (task 8 not done): `FirstVisitBanner.tsx` is still the Phase 7 inline `<section aria-label="Demo tip">` bar. Its dismissal is kept in localStorage, so "stays dismissed" holds by code, but it is not a toast. Logged in known issues._

## Comments
- [ ] A student comment shows the degree chip and an alias; an author comment shows the association badge and "<Association> team".
- [ ] The same visitor commenting as a student, then as two different authors, shows three different labels.

## Lab
- [ ] "Suggest" returns 3 suggestions with 3 different pairs, each with a richer topic, twist and contributions. _Needs a real Suggest from a browser session (not sent). Code: `lib/lab-suggestions.test.ts` (3 suggestions, 3 valid and different pairs, retry on bad output) and `app/actions/lab-suggest.test.ts` pass._
- [ ] Picking one publishes it; the counter drops by one only. _Needs a real Suggest and pick. Code: `lib/lab-pick.test.ts` passes (pick writes no attempt)._
- [ ] "Choose the associations myself" still works. _Live `/lab` serves the "Choose the associations myself" toggle and the copy "Describe your idea and press Suggest, or choose 2 associations yourself". Generating one creature through it needs a browser._
- [x] With `LAB_DAILY_LIMIT=2`, the third attempt is refused with the reset time. _Equivalent check: `lib/limits.test.ts` "LAB_DAILY_LIMIT=2: the third attempt is refused" plus the fallback and reset-label tests pass. Live `GET /api/lab` returns `limit: 10, tier: "friend"`, so production uses the default. The variable was not changed on the deployment._
- [x] Without the model, the demo vault still returns 3 suggestions. _Equivalent check: `app/actions/lab-suggest.test.ts` "falls back to the demo vault when the model is unavailable" returns 3 demo suggestions with 3 different pairs after main, retry and fallback fail; `lib/demo-suggestions.test.ts` passes for every degree. Not triggered live._

## Creature page
- [ ] Acting as an author of the pair on a Voted creature, Accept and Decline appear on the page; Accept moves it to Stitching in place. _Needs Act as. Live Voted creatures to use: `green-books-talk` (Fang Finance + Witch Consulting) and `otter-sql-clinic` (GHOUL + The Ghost Press). `CreatureDecision.test.tsx`, `lib/decision.test.ts` and `lib/decision-write.test.ts` pass._
- [ ] Authors of other associations and students see the answers but no buttons. _Student half passes live: as the default Student, `green-books-talk`, `otter-sql-clinic` (Voted), `pirate-pitch-jam`, `sourdough-sorting` and `deep-learning-workshop-with-creative-cod-ddf72785` (Stitching) show both answers plus "Only authors of this creature's two associations can accept or decline it.", and no Accept or Decline button. The other-author half needs Act as. Seed answers contradict some statuses (logged in known issues)._
- [ ] Stitching creatures show the needle animation; Alive creatures breathe and blink; Proposed and Voted stay still. _Fails (task 7 not done): the live creature SVG has only its base class and no needle, spark, blink or status class. Logged in known issues._
- [ ] With reduced motion, nothing moves but the states are still clear. _Fails (task 7 not done): there is no looping status animation yet, so there is no static glow or static needle for reduced motion either. Only the Phase 6/7 one-off Alive flash exists. Logged in known issues._

## Language
- [ ] EN/ES switch changes every visible text, associations and degrees, and `<html lang>`.
- [ ] A creature created in Spanish also shows in English (and the reverse).

## Associations
- [ ] Search finds "drones", "debate", "Linux", "periodismo" and ignores accents; interest chips filter; the URL keeps the query.
- [ ] The profile page shows profile, activity chart, tabs and health; "Waiting for your answer" appears only when acting as its author.
- [ ] Degree chips with icon and colour appear on cards, detail, filters and the lab.

## Still to verify by hand (run 1)
Use a private window on the deployed URL, or on the preview after signing in to Vercel. Each step writes only to your own anonymous session, except where it says it publishes or answers.
1. **Act as Lucía · Law.** Open the persona pill and check the list shows 4 students and 15 authors. Pick "Lucía · Law", then open `/lab`. Expect a Law chip and no degree picker.
2. **Suggest (1 attempt).** Note "attempts left", type an idea of 280 characters or fewer, and press Suggest. Expect 3 cards side by side, each with a different pair, a richer topic, title, format, summary, twist and two contributions.
3. **Pick (publishes).** Pick one card. Expect a Proposed creature, and expect "attempts left" to be one lower than before step 2, not two.
4. **Manual flow (1 attempt, publishes).** Use "Choose the associations myself", pick 2 associations and generate. Expect 1 version, as in Phase 7. Steps 2 to 4 use 2 attempts in total.
5. **Author decision (writes an answer).** Act as "Fang Finance author" and open `/creatures/green-books-talk` (Voted). Expect Accept and Decline. Press Accept with an optional next step. Expect the page to turn Stitching in place (stepper and answer), with no redirect to `/author`.
6. **Other author.** Act as "GHOUL author" and open `/creatures/green-books-talk`. Expect both answers and no buttons.
7. **Theme picker, toast, top bar, animations and reduced motion.** Re-check after tasks 7 and 8: picker closes on select with focus on its button, toast stays dismissed after reload, top bar ≤ 56 px in one row at 360 px and on desktop, needle on Stitching, breathing and blink on Alive, and nothing moving with "Reduce motion" on.
