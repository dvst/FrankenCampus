# Design: Phase 6

## Overview
Polish layer over the phase 1 to 5 app (Next.js App Router + TypeScript on Vercel `iad1`, Supabase free tier, Bedrock Converse). No new services. Adapt file names to the existing structure; do not rewrite working modules.

```
data/degrees.json, associations.json  -> imported at build time
app/(pages) Server Components         -> cached reads + parallel queries
components/TopBar, Breadcrumbs, RoleBadge, StatusStepper, Creature, StitchingAnimation, Tour
lib/timing.ts, copy.ts, creature.ts, creature-parts.ts, lab/*, limits.ts
.github/workflows/keepalive.yml
```

## Speed (Req 1)
- `data/degrees.json` and `data/associations.json` imported at build time; remove their Supabase reads and the client fetch of "Loading degrees…".
- Server Components fetch dynamic data; wrap in `unstable_cache` (revalidate 30) with tag `creatures`; call `revalidateTag('creatures')` after vote, create and stitch.
- With Cache Components, put time-dependent bits (`Date.now()`) in small client components or `<Suspense>` instead of `force-dynamic` on the whole page.
- `SessionBootstrap` runs after first paint; `ensureSession()` is awaited only in vote/create actions.
- Migration `supabase/migrations/<ts>_indexes.sql`: indexes on `creatures(degree_id, status)`, `votes(creature_id)`, `creature_associations(creature_id)`, `association_authors(user_id)`; adapt to the real schema and confirm with `EXPLAIN`.
- `lib/timing.ts`: `timed(label, fn)` logs `{label, ms}` as JSON and accumulates entries for a `Server-Timing` header.
- `docs/perf-notes.md`: table of baseline vs final per page (home, creatures list, creature detail, lab).
- Region: `vercel.json` `"regions": ["iad1"]`; Supabase in East US (N. Virginia).

## Association names (Req 2)
- `data/associations.json` (provided) is the single source: `id`, `name`, `initials`, `category`, `color`, `tagline`, `description`.
- Seed and demo creatures read the JSON. The end state is what matters: the seed and the database hold none of the previous names. A migration by id may be used to get there but is not required.
- `scripts/check-forbidden.mjs` greps tracked files for the real university acronym (hard-coded in the script) and every term in `scripts/forbidden-terms.txt` and for secret patterns (`AKIA`, `sk-`, `service_role`). The terms file is required and supplied out-of-band (CI secret `FORBIDDEN_TERMS` or local git-ignored file); the script exits non-zero if it is missing.

## Navigation and roles (Req 3, 4)
- `components/TopBar.tsx` (sticky, `<nav aria-label="Main">`), `Breadcrumbs.tsx`, mobile menu with a button (`aria-expanded`).
- `RoleBadge.tsx` with an accessible tooltip (`aria-describedby`, shown on hover and focus).
- `lib/role.ts` `getRole()` server-side: author if the user is in `association_authors`, else student. Server actions re-check the role; the UI only hides or disables.
- Disabled actions use `aria-disabled` plus tooltip text from `lib/copy.ts`.

## Status stepper (Req 5)
- `components/StatusStepper.tsx` props: `status`, `compact`. Stage list, icon and tooltip text from `lib/copy.ts`. Every stage always renders both icon and text label (also in `compact`). Same tooltip primitive as the role badge (Radix Tooltip or small custom).
- Only the detail page adds a "What can I do now?" line per stage; cards do not.

## Lab resilience and limits (Req 6)
- `lib/lab/bedrock.ts`: Converse call, model ids from env with defaults, timeout 20 s, one retry of the main model; the fallback model is invoked only if the retry also fails, and a valid main response is always used as is.
- `lib/lab/schema.ts`: zod schema for the output (`rejected`, `name`, `pitch`, `associationIds`, …); check `associationIds` equals the selection.
- `lib/lab/guard.ts`: offensive-word filter; student text wrapped in delimiters; instruction to ignore instructions inside.
- `lib/lab/errors.ts`: `LabError` with the five codes; `components/LabBanner.tsx` maps each code to themed copy and is always rendered: it also shows a themed success status banner (copy from `lib/copy.ts`) when there is no error.
- `lib/limits.ts`: per-user daily count (table `lab_usage`), judge tier when `code === process.env.JUDGE_ACCESS_CODE` (constant-time compare), global count against `DAILY_GLOBAL_CAP`.
- Demo mode: `data/demo-creatures.json` (fictional names only) returned when the model or the limits block, with a visible "demo" tag.
- Env (server only, documented in `.env.example` without values): `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `LAB_MODEL_ID`, `LAB_FALLBACK_MODEL_ID`, `JUDGE_ACCESS_CODE`, `DAILY_GLOBAL_CAP`.

## Comic theme (Req 7)
- CSS variables in `globals.css`: `--ink`, `--bg`, `--acid`, `--orange`, `--purple`, `--pink`, `--outline: 3px solid var(--ink)`, `--shadow: 4px 4px 0 var(--ink)`.
- Utilities `.comic-card`, `.comic-button`, `.comic-badge`; fonts with `next/font/google`; microcopy in `lib/copy.ts`.
- Check contrast of every text/background pair (≥ 4.5:1) and wrap animations in `@media (prefers-reduced-motion: no-preference)`.

## Creatures (Req 8)
- `lib/creature-parts.ts`: SVG parts (≥ 4 bodies, 4 heads, 4 eyes, 4 mouths, 1 or 2 accessories per category).
- `lib/creature.ts`: FNV-1a hash of id → seeded RNG → body/head/eyes/mouth; accessories from association categories; colours from association `color`.
- `components/Creature.tsx`: inline SVG, `role="img"`, `aria-label`.
- `components/StitchingAnimation.tsx`: badges slide together with a dashed stitch line; with reduced motion all selected badges are shown statically in their final composed positions.
- Later option (not now): async AI image with a placeholder SVG and moderation.

## Onboarding (Req 9)
- driver.js (MIT, small) or custom popovers; steps by role:
  - Student: menu → degree picker → creature card stepper → vote button / Lab.
  - Author: role badge → My association → stitch action.
- Storage key `fc-tour-v1`; every read and write inside try/catch; "Take the tour" in the menu.

## Observability and availability (Req 10)
- `@vercel/analytics` and `@vercel/speed-insights` in `app/layout.tsx`.
- `.github/workflows/keepalive.yml`: daily cron, `curl` the home page and call a lightweight `/api/health` route that reads two different tables. Use `curl --fail` and no `continue-on-error`, so a failed ping or read fails the run.

## QA (Req 11)
- `docs/qa-checklist.md` (provided) is copied from the PRD test plan and extended per spec. Each item is ticked after running it on the deployed URL.

## Error handling
Every server action returns `{ok:false, code}`; the UI never shows stack traces or raw provider messages.

## Testing strategy
Manual checklist plus light automated checks: unit tests for `creature.ts` determinism, `schema.ts`, `limits.ts` and `getRole`; `npm run build`; `scripts/check-forbidden.mjs` in CI.
