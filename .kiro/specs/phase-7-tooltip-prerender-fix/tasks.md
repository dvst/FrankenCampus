# Implementation Plan

- [x] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - Tooltip crashes on non-element children
  - **CRITICAL**: This test MUST FAIL on unfixed code. Failure confirms the bug.
  - **DO NOT fix the test or the code when it fails**
  - Add `app/components/Tooltip.test.tsx` (or extend it if present)
  - Render `Tooltip` with a lazy-style child (object with `$$typeof: Symbol.for("react.lazy")` and no `props`), with a string child, and with `wrapTrigger` and plain content
  - Assert: no throw, exactly one focusable trigger, its `aria-describedby` includes the `role="tooltip"` id
  - Run on UNFIXED code. Expected: `TypeError ... reading 'aria-describedby'`
  - Record the counterexamples. If plain elements also fail, re-hypothesize before continuing
  - _Requirements: 1.1, 1.2, 2.1, 2.2_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Tooltip behaviour and lookup results
  - **IMPORTANT**: Follow observation-first methodology
  - Observe on UNFIXED code: a `<button aria-describedby="a">` child gets `aria-describedby="a <id>"`; hover and focus open the tooltip; blur and leave close it; Escape dismisses until next hover or focus; tooltip text is in the HTML with `hidden` while closed; one tab stop
  - Write tests (property-based over event sequences if `fast-check` is installed) asserting those observations, including `DisabledAction`
  - Confirm existing tests for `lib/role` and `lib/auth-state` still pass
  - Run on UNFIXED code. Expected: PASS
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [x] 3. Fix Tooltip crash and Date.now() prerender warning

  - [x] 3.1 Fix Tooltip and its callers
    - In `app/components/Tooltip.tsx`: widen `children` to `ReactNode`, add `wrapTrigger`, guard `cloneElement` with `isValidElement` and defined `props`, add the non-element fallback with a single tab stop
    - In `StatusStepper.tsx` and `RoleBadge.tsx`: drop the inner `<span tabIndex={0}>`, pass plain content with `wrapTrigger`, keep visuals and contrast
    - Keep hover, focus, Escape and reduced-motion logic unchanged
    - _Bug_Condition: isBugCondition(input) where input.kind = "tooltip" and children is not a resolved element_
    - _Expected_Behavior: no throw, one focusable trigger linked to the tooltip id_
    - _Preservation: show/hide, Escape, aria-describedby merge, single tab stop, reduced motion_
    - _Requirements: 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 3.5_

  - [x] 3.2 Wait for request time in the lookups
    - In `lib/get-role.ts`, import `connection` from `next/server` and `await connection()` first in `getViewer` and `getSessionKind`
    - Confirm the API in `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/connection.md` before editing
    - Add a unit test that `connection()` is called before `createClient()`
    - Note only: home and lab build as Partial Prerender (◐) per `docs/known-issues.md`. Do not change that
    - Do not touch RLS, guardrails or limits
    - _Bug_Condition: isBugCondition(input) where input.kind = "lookup" and phase = "prerender"_
    - _Expected_Behavior: no Date.now() prerender warning for /creatures/[creatureId] and /degrees/[degreeId]_
    - _Preservation: same Viewer, Role and SessionKind values, cache dedupe_
    - _Requirements: 2.3, 3.6_

  - [x] 3.3 Add the migration-order note to the docs
    - In `docs/DEPLOY.md` (Supabase section) and the README Supabase setup, state that migrations must be applied before deploying code that needs them, naming the missing `creatures.description` column as the earlier failure
    - Add any migrations missing from the DEPLOY.md list (`...06` to `...10`) after checking `supabase/migrations`
    - Keep text in English, no secrets or real names
    - _Requirements: 2.4_

  - [x] 3.4 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Tooltip tolerates non-element children
    - **IMPORTANT**: Re-run the SAME test from task 1. Do NOT write a new test
    - **EXPECTED OUTCOME**: Test PASSES
    - _Requirements: 2.1, 2.2_

  - [x] 3.5 Verify preservation tests still pass
    - **Property 2: Preservation** - Tooltip behaviour and lookup results
    - **IMPORTANT**: Re-run the SAME tests from task 2. Do NOT write new tests
    - **EXPECTED OUTCOME**: Tests PASS
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [x] 4. Checkpoint - Final checks
  - Run the full vitest suite
  - Run `npm run build`
  - Run `node scripts/check-forbidden.mjs`
  - Run `npm run check:contrast`
  - Manual (needs a dev server or preview): open `/creatures/[creatureId]` and `/degrees/[degreeId]`, confirm no error boundary and no `Date.now()` message, Tab reaches each tooltip trigger once, Escape closes it
  - If a command cannot be run, say so in the chat. Ask the user if questions arise
  - _Requirements: 3.7_
