# Tooltip Prerender Fix Bugfix Design

## Overview

Two small fixes. (1) `Tooltip` stops reading `children.props` for server-sent children. Callers that only need a focusable label (`StatusStepper`, `RoleBadge`) pass plain content and let `Tooltip` render the focusable trigger itself. For any other non-element children, `Tooltip` falls back safely instead of throwing. (2) `getViewer` and `getSessionKind` call `await connection()` first, so the Supabase clock read happens only at request time. A docs note covers migration ordering.

## Glossary

- **Bug_Condition (C)**: `Tooltip` gets `children` that is not a resolved element with `props` (Bug 1), or the role/session lookup runs during prerender (Bug 2).
- **Property (P)**: No throw, one focusable trigger linked to the tooltip; no `Date.now()` prerender warning.
- **Preservation**: Hover/focus show, Escape dismiss, `aria-describedby` link, tooltip text in HTML, reduced motion, single tab stop, `DisabledAction` button behaviour, same role/session results.
- **Tooltip**: client component in `app/components/Tooltip.tsx`.
- **getViewer / getSessionKind**: cached server functions in `lib/get-role.ts`.
- **connection()**: `next/server` function that stops prerendering and waits for a request (see `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/connection.md`; it is meant for components that need per-request values such as `new Date()`).

## Bug Details

### Bug Condition

Bug 1: the root cause is unconfirmed. React 19 may hand a client component an unresolved lazy reference for server-sent children. The Phase 7 `<ViewTransition>` wrappers in `app/template.tsx` and the detail page are the suspected trigger. `Tooltip` reads `children.props["aria-describedby"]` and calls `cloneElement`, so an element without `props` throws. Bug 2: `getClaims()` reads the clock for JWT expiry during the prerender pass.

```
FUNCTION isBugCondition(input)
  INPUT: input of type { kind: "tooltip", children } OR { kind: "lookup", phase }
  OUTPUT: boolean

  IF input.kind = "tooltip" THEN
    RETURN NOT (isValidElement(input.children) AND input.children.props IS DEFINED)
  ELSE
    RETURN input.phase = "prerender"
           AND (getViewer or getSessionKind) reaches supabase.auth.getClaims()
  END IF
END FUNCTION
```

### Examples

- `<Tooltip content="..."><LazyLike /></Tooltip>` where children has no `props`: throws today; should render.
- Detail page with `StatusStepper` and `RoleBadge`: error boundary today; should show the creature.
- `/degrees/[degreeId]` in dev: logs the `Date.now()` error from `TopBar`; should be silent.
- `<Tooltip content="x"><button aria-describedby="a">Go</button></Tooltip>`: works today and must still give `aria-describedby="a <id>"`.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Show on hover and focus; hide on leave and blur; Escape dismisses until next hover or focus.
- Tooltip text always in the HTML, linked by `aria-describedby`, hidden until open.
- Fade-in only under `prefers-reduced-motion: no-preference`.
- Exactly one tab stop per tooltip.
- `DisabledAction` (button child) merges `aria-describedby` as before.
- `Viewer`, `Role`, `SessionKind` values and per-request `cache` dedupe.

**Scope:** every tooltip whose child is a resolved element, and every lookup at request time, behaves the same. No change to RLS, guardrails, limits, or demo mode.

## Hypothesized Root Cause

1. **Lazy server children**: React 19 streams server children as lazy references; `children.props` is `undefined` for them. Likely surfaced by `<ViewTransition>` wrappers.
2. **Fragile API**: `Tooltip` requires a client-resolved single element, which a server caller cannot guarantee.
3. **Clock read in prerender**: `getClaims()` reads the clock before any request-time API is awaited in the dev prerender pass, even though `createClient()` awaits `cookies()`.
4. **Partial Prerender**: home and lab already build as Partial Prerender (◐) per `docs/known-issues.md`. This is noted only; changing it is out of scope.

If task 1 shows the failure also occurs with plain elements, re-hypothesize before fixing.

## Correctness Properties

Property 1: Bug Condition - Tooltip tolerates non-element children and lookups wait for request time

_For any_ input where the bug condition holds, the fixed `Tooltip` SHALL render without throwing, exposing one focusable trigger whose `aria-describedby` includes the tooltip id, and the fixed `getViewer` and `getSessionKind` SHALL await `connection()` before calling Supabase.

**Validates: Requirements 2.1, 2.2, 2.3**

Property 2: Preservation - Tooltip behaviour and lookup results

_For any_ input where the bug condition does NOT hold, the fixed code SHALL behave as the original: same show/hide/Escape behaviour, same `aria-describedby` merge, one tab stop, and the same returned role and session values.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7**

## Fix Implementation

### Changes Required

**File**: `app/components/Tooltip.tsx`

1. Widen `children` to `ReactNode` and add an optional prop `wrapTrigger?: boolean`.
2. When `wrapTrigger` is true, render `<span tabIndex={0} aria-describedby={id}>{children}</span>` inside the wrapper. `children` is plain content, so there is no inner focusable element.
3. Otherwise, if `isValidElement(children)` and `children.props` is defined, keep the `cloneElement` path with the merged `aria-describedby`.
4. Otherwise (non-element fallback), render children inside a wrapper `<span aria-describedby={id}>`. Add `tabIndex={0}` only when the type of child is unknown and no resolved element is available, which keeps one tab stop for the lazy case that task 1 reproduces. Document this choice in the component comment.
5. Keep the hover, focus, Escape and CSS logic untouched.

**Files**: `app/components/StatusStepper.tsx`, `app/components/RoleBadge.tsx` (and the trigger styling they own)

6. Remove the inner `<span tabIndex={0}>` and pass its content with `wrapTrigger`. Move any trigger class to a wrapper class so visuals stay the same.

**File**: `lib/get-role.ts`

7. `import { connection } from "next/server"` and `await connection()` as the first line of the `getViewer` and `getSessionKind` bodies, before `createClient()`. Keep `cache` and `server-only`.

**File**: `docs/DEPLOY.md` (and one line in `README.md` Supabase setup)

8. Add a note: apply all Supabase migrations before deploying code that depends on them; the missing `creatures.description` column broke pages earlier. Also list the migrations from `...06` onward that the file does not mention yet, only if they are missing.

## Testing Strategy

### Validation Approach

Reproduce the Tooltip crash on unfixed code, fix, then confirm preservation. Bug 2 is verified by the dev log and build output, since it needs a Next.js runtime.

### Exploratory Bug Condition Checking

**Goal**: Show the crash before the fix and test the root-cause hypothesis.

**Test Plan**: In `app/components/Tooltip.test.tsx`, render `Tooltip` with non-element children (a `Symbol(react.lazy)` object with no `props`, and a plain string). Run on UNFIXED code.

**Test Cases**:
1. **Lazy-style child**: children is `{ $$typeof: Symbol.for("react.lazy"), _payload: ..., _init: ... }` (will fail on unfixed code)
2. **String child**: `<Tooltip content="x">text</Tooltip>` (will fail on unfixed code)
3. **Wrapped trigger**: `<Tooltip wrapTrigger content="x">label</Tooltip>` (will fail on unfixed code, prop does not exist)

**Expected Counterexamples**:
- `TypeError: Cannot read properties of undefined (reading 'aria-describedby')`
- Possible causes: lazy children, `<ViewTransition>` wrapping, or any non-element child.

### Fix Checking

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  result := fixed(input)
  ASSERT no_throw(result)
  ASSERT tooltipTriggerCount(result) = 1
  ASSERT describedByIncludes(trigger(result), tooltipId(result))
END FOR
```

### Preservation Checking

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT original(input) = fixed(input)
END FOR
```

**Testing Approach**: property-based tests with `fast-check` if it is already a dependency, otherwise table-driven tests over generated child types.

**Test Cases**:
1. **Button child**: `aria-describedby` is merged and no extra tab stop.
2. **Hover/focus/Escape**: tooltip opens, Escape closes, hover again reopens.
3. **Text in HTML**: tooltip element exists with `hidden` while closed.
4. **Lookup results**: existing `lib/role` and `lib/auth-state` tests still pass.

### Unit Tests

- Tooltip with lazy-style, string and `wrapTrigger` children.
- Tooltip with button child and existing `aria-describedby`.
- `StatusStepper` and `RoleBadge` render one focusable trigger each.
- `get-role` calls `connection()` before `createClient()` (mock `next/server`).

### Property-Based Tests

- For any mix of hover, focus, blur and Escape events, `hidden` equals `!(hover || focus) || dismissed`.
- For any existing `aria-describedby` string, the merged value contains it and the tooltip id.

### Integration Tests

- `npm run build` succeeds and `/creatures/[creatureId]` renders in a built or dev run without the error boundary.
- Dev log for `/creatures/[creatureId]` and `/degrees/[degreeId]` has no `Date.now()` error (manual check, a browser or dev server is needed).
- `node scripts/check-forbidden.mjs` and `npm run check:contrast` pass.
