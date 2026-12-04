# Bugfix Requirements Document

## Introduction

Two defects appeared after Phase 7. First, the creature detail page (`/creatures/[creatureId]`) crashes with `TypeError: Cannot read properties of undefined (reading 'aria-describedby')` inside `Tooltip`, so the error boundary shows "The graveyard is unreachable". The page worked in Phase 6 and `Tooltip`, `StatusStepper` and `RoleBadge` have not changed since, so the likely trigger is the Phase 7 `<ViewTransition>` wrappers, which may deliver server-sent children to the client component as an unresolved reference without `props` (unconfirmed). Second, in development, `/creatures/[creatureId]` and `/degrees/[degreeId]` log a prerender error about the unstable value `Date.now()`, raised under `TopBar` by the Supabase session lookup behind `AuthorNavItem`.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN `Tooltip` receives `children` that is not a resolved React element (no `props`), for example a server-sent child arriving as a lazy reference, THEN the system throws `TypeError` reading `aria-describedby` and the page shows the error boundary.

1.2 WHEN the creature detail page renders `StatusStepper` or `RoleBadge` (server components that pass a `<span tabIndex={0}>` trigger to `Tooltip`) THEN the system crashes the whole page instead of showing the creature.

1.3 WHEN `/creatures/[creatureId]` or `/degrees/[degreeId]` is prerendered in development and `AuthorNavItem` calls `getRole()` or `getSessionKind()` THEN the system reports "encountered the unstable value Date.now()" because the Supabase `getClaims()` call reads the clock before request time is established.

### Expected Behavior (Correct)

2.1 WHEN `Tooltip` receives `children` that is not a resolved React element THEN the system SHALL render without throwing, using a wrapper that is itself the single focusable trigger and carries `aria-describedby`.

2.2 WHEN the creature detail page renders `StatusStepper` or `RoleBadge` THEN the system SHALL show the page with working tooltips.

2.3 WHEN `getViewer()` or `getSessionKind()` runs THEN the system SHALL wait for request time (`await connection()` from `next/server`) before touching Supabase, so no clock read happens during prerender and the warning is not logged.

2.4 WHEN the repository docs describe deployment THEN the system SHALL state that Supabase migrations must be applied before the code that needs them is deployed.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the pointer enters the trigger or it receives keyboard focus THEN the system SHALL CONTINUE TO show the tooltip, and hide it on pointer leave and blur.

3.2 WHEN the tooltip is open and Escape is pressed THEN the system SHALL CONTINUE TO dismiss it until the next hover or focus (WCAG 1.4.13).

3.3 WHEN the tooltip renders THEN the system SHALL CONTINUE TO keep its text in the HTML (hidden until shown), link it with `aria-describedby`, and expose exactly one tab stop.

3.4 WHEN `prefers-reduced-motion: reduce` is set THEN the system SHALL CONTINUE TO skip the tooltip fade-in.

3.5 WHEN `DisabledAction` passes a `<button>`, or any caller passes a resolved focusable element with its own `aria-describedby`, THEN the system SHALL CONTINUE TO render that element with a merged `aria-describedby`.

3.6 WHEN the role and session lookups run THEN the system SHALL CONTINUE TO return the same `Viewer`, `Role` and `SessionKind` values, deduplicated per request by `cache`, with RLS, guardrails and limits untouched.

3.7 WHEN pages are built THEN the system SHALL CONTINUE TO pass `npm run build`, `node scripts/check-forbidden.mjs` and `npm run check:contrast`.
