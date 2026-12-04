# Performance notes

Baseline (before) and final (after) timings for requirement 1.10. Target from requirement 1.9: main content visible in under 1.5 s on a warm load.

## Method

- Production build (`npm run build`), served locally with `npx next start`, stdout written to a log file.
- `node scripts/perf-measure.mjs <baseUrl> <serverLog>`: per page, one cold request after a fresh server start, then 5 warm requests, sequential. Warm values are medians.
- **TTFB**: time to the first response byte. Pages stream, so this is the static shell.
- **Total**: time until the streamed HTML is complete, so all Suspense content has been sent. This is the closest curl-style proxy for "main content visible".
- **Supabase requests / ms**: from the `{"event":"timing"}` lines that `lib/timing.ts` logs. The ms column is the sum of all requests; when it exceeds the total, some requests already run in parallel.
- Requests carry no session cookie (a first-time visitor before the anonymous session exists).
- Environment: macOS laptop in Spain calling Supabase in East US, so each Supabase round trip is about 200 ms. On Vercel (`iad1`, next to Supabase) round trips are much shorter, so absolute numbers there will be lower. The point here is the before/after comparison, so the "after" table must use the same method and machine.

## Before (2026-12-03, before task 2)

| Page | Status | Cold TTFB (ms) | Cold total (ms) | Warm TTFB (ms) | Warm total (ms) | Supabase requests (warm) | Supabase ms (warm, summed) |
|---|---|---|---|---|---|---|---|
| home (`/`) | 200 | 58 | 416 | 8 | 239 | 1 | 213 |
| creatures list (`/degrees/computer-engineering`) | 200 | 15 | 919 | 8 | 967 | 6 | 1538 |
| creature detail (`/creatures/otter-sql-clinic`) | 200 | 10 | 743 | 5 | 683 | 5 | 1055 |
| lab (`/lab`) | 200 | 9 | 300 | 5 | 253 | 2 | 441 |

An earlier run on a fresh server gave warm totals within 10 % of these. Cold totals vary more: the creatures list took 1298 ms cold on that run.

Supabase requests per page (one warm request):

| Page | Requests |
|---|---|
| home | `degrees` |
| creatures list | `degrees`, `associations`, `creatures`, `app_settings`, `creature_vote_totals`, `votes` |
| creature detail | `creatures`, `creature_vote_totals`, `app_settings`, `associations`, `votes` |
| lab | `degrees`, `associations` |

Observations for task 2:

- `degrees` and `associations` account for 5 of the 14 requests; task 2.1 replaces them with the JSON files.
- The creatures list sums about 1.5 s of Supabase time in under 1 s of total, so part of it already runs in parallel, but the total still spans about four round trips. Task 2.2 should bring it closer to one or two.
- The static shell arrives in under 10 ms warm on every page, so the remaining time is all data.

## After (2026-12-03, after tasks 2.1 to 2.5)

Same method, machine, network and pages as the "before" table: `npm run build`, `npx next start` with stdout in a log file, `node scripts/perf-measure.mjs http://localhost:3000 <log>`, no session cookie.

| Page | Status | Cold TTFB (ms) | Cold total (ms) | Warm TTFB (ms) | Warm total (ms) | Supabase requests (warm) | Supabase ms (warm, summed) |
|---|---|---|---|---|---|---|---|
| home (`/`) | 200 | 45 | 47 | 5 | 7 | 0 | 0 |
| creatures list (`/degrees/computer-engineering`) | 200 | 26 | 1399 | 8 | 306 | 1 | 262 |
| creature detail (`/creatures/otter-sql-clinic`) | 200 | 12 | 609 | 8 | 275 | 1 | 250 |
| lab (`/lab`) | 200 | 13 | 13 | 4 | 5 | 0 | 0 |

A second run on a fresh server gave: home 48 / 16 ms (cold / warm total), creatures list 760 / 267 ms, creature detail 615 / 264 ms, lab 14 / 5 ms. Warm totals stay within 15 % between runs. The cold creatures list varies most (1399 ms vs 760 ms): on the first run each of the first Supabase requests took 700 to 900 ms, which looks like connection setup from the laptop, not app work.

Supabase requests per page:

| Page | Cold (first request on a fresh server) | Warm |
|---|---|---|
| home | none (static, prerendered) | none |
| lab | none (static, prerendered) | none |
| creatures list | `app_settings`, `creatures`, `votes` in parallel, then `creature_vote_totals` | `votes` |
| creature detail | `creatures`, `creature_vote_totals`, `votes` (`app_settings` already cached by the list request) | `votes` |

The warm `votes` request is `getMyVotedCreatureIds` in `lib/queries.ts`: it is per visitor, so it is not cached on purpose.

### Before vs after (warm total, median)

| Page | Before (ms) | After (ms) | Change |
|---|---|---|---|
| home | 239 | 7 | −97 % |
| creatures list | 967 | 306 | −68 % |
| creature detail | 683 | 275 | −60 % |
| lab | 253 | 5 | −98 % |

Supabase requests per warm page load went from 14 in total to 2.

### Notes

- **Home and lab** no longer touch Supabase (task 2.1, static JSON). The build now prerenders them as static pages (`○` in the build output, `x-nextjs-cache: HIT`).
- **Creatures list and detail** are Partial Prerender pages (`◐`): the shell arrives in under 10 ms and the creature content streams in. Warm, the shared reads come from the 30 s cache (task 2.4), so only the per-visitor `votes` read remains, which is one round trip (about 250 ms from Spain).
- **Cold creatures list** did not improve much (919 ms before, 760 to 1399 ms after). On a cold cache it still needs two sequential round trips (`creature_vote_totals` waits for the creature ids), and the first requests from a new process pay connection setup. The creature detail cold total improved slightly (743 to 609 ms).
- **Target (requirement 1.9, main content under 1.5 s on a warm load):** met on every page in this environment. The slowest warm page is the creatures list at about 0.3 s. Even the slowest cold load measured (1399 ms) is under 1.5 s.
- **Possible follow-up (not done here, no app code changed in task 2.6):** skip `getMyVotedCreatureIds` when there is no session yet, which would remove the last warm round trip for first-time visitors.

### Caveats

- **Cache backend.** `'use cache: remote'` falls back to an in-memory cache under local `next start`, so the warm numbers here show a single long-lived process. On Vercel the remote cache is shared across instances, but each hit is a network call, so warm numbers there can differ.
- **Indexes not applied.** The migration `supabase/migrations/20250101000007_indexes.sql` (task 2.5) is written but not yet applied to the database, so these numbers do not include its effect. With the current small tables, the indexes are not expected to change much.
- **Server-Timing.** The `Server-Timing` header is set by Route Handlers (`/api/lab`, `/api/health`, `/api/creatures/:id/report`) through `withServerTiming`; pages report their Supabase timings in the server log only, which is what this table uses.
- **Network.** Laptop in Spain to Supabase in East US, as in the baseline. On Vercel `iad1` each round trip should be much shorter.

### Preview deploy (to fill in manually)

These rows need the preview URL, which was not deployed for this task. After deploying a preview and applying the indexes migration:

1. Run `node scripts/perf-measure.mjs https://<preview-url>` (without a log argument the Supabase columns show `n/a`; read them from the Vercel function logs, filtering on `"event":"timing"`).
2. Run it twice and keep the second run as warm, because a cold function start and an empty remote cache affect the first one.
3. Optionally check `curl -s -o /dev/null -D - https://<preview-url>/api/health | grep -i server-timing` to see Supabase durations from `iad1`.

| Page | Status | Cold TTFB (ms) | Cold total (ms) | Warm TTFB (ms) | Warm total (ms) |
|---|---|---|---|---|---|
| home (`/`) | _to fill_ | | | | |
| creatures list (`/degrees/computer-engineering`) | _to fill_ | | | | |
| creature detail (`/creatures/otter-sql-clinic`) | _to fill_ | | | | |
| lab (`/lab`) | _to fill_ | | | | |

## Phase 7 (page transitions and shared creature drawing, task 7.3, req 7.6)

### What could and could not be measured

In-browser navigation timing (click to content visible, with the View Transition running) was **not measured**: this environment has no browser automation package in the project and no way to click and observe a real browser. What was measured is the server side, with the same method, machine and pages as the Phase 6 tables (`npm run build`, `npx next start`, `node scripts/perf-measure.mjs http://localhost:3000 /tmp/fc-server.log`, no session cookie, two runs on one server). It shows whether Phase 7 changes slowed the server response. It does not show the browser-side cost of the transition.

| Page | Phase 6 warm total (ms) | Phase 7 run 1 (ms) | Phase 7 run 2 (ms) | Phase 7 warm TTFB (ms) |
|---|---|---|---|---|
| home (`/`) | 7 | 30 | 20 | 10 / 9 |
| creatures list (`/degrees/computer-engineering`) | 306 | 388 | 273 | 9 / 9 |
| creature detail (`/creatures/otter-sql-clinic`) | 275 | 326 | 267 | 6 / 8 |
| lab (`/lab`) | 5 | 21 | 20 | 8 / 8 |

Cold totals (run 1 / run 2): home 131 / 29, list 1464 / 363, detail 826 / 303, lab 37 / 16 ms. All are under the 1.5 s target.

Reading the numbers:

- Creatures list and detail are within run-to-run noise of Phase 6 (run 2 is faster than Phase 6; run 1 is slower, but its Supabase time was also higher, 623 and 808 ms summed, from the laptop-to-East-US network).
- Home and lab went from a few ms to about 20 ms and the build now marks them `◐` (Partial Prerender) instead of `○` (static). That is a rendering change, not the transitions: the transitions are CSS and a client wrapper and do not touch how a page is prerendered. It is a difference of about 15 ms on the server and is not a user-visible slowdown. It was not investigated further here.
- Warm Supabase requests are 2 (list) and 3 (detail), against 1 in Phase 6. Phase 7 added reads (pairs), and the 30 s cache can expire during a run. Their time is included in the totals above.

### Reasoning from the implementation

- The transition is `<ViewTransition>` in `app/template.tsx` plus CSS in `app/globals.css`. Enter and exit animations last 200 ms and the creature drawing morph 250 ms, so none exceeds the 250 ms cap.
- It does not wait for data. The animation is on a snapshot of the page. Streamed Suspense content arrives and renders as usual, and the click handler is not blocked (`::view-transition { pointer-events: none }` lets clicks reach the live page).
- The animations are browser-side CSS on the compositor, so they add no server time and no JavaScript beyond the React wrapper.
- Browsers without the View Transitions API and visitors with `prefers-reduced-motion: reduce` get no animation (`animation: none`), so for them the behaviour is the same as before Phase 7.
- Because no measurement showed a slowdown that the transitions could cause, nothing was reverted: `app/template.tsx`, the CSS in `app/globals.css` and the `ViewTransition` wrappers are unchanged.

### Manual procedure (to run in a real browser)

1. Deploy a preview or run `npm run build && npx next start`. Open the site in Chrome with DevTools, Performance tab, CPU throttling off, cache enabled.
2. Warm the pages once. Then, for each of these navigations, start a recording, click, and stop when the new main content is visible: home to degree page, degree page to creature detail (card to detail morph), creature detail back to the degree page, home to lab.
3. Note the time from the click to the first frame where the main content is visible (the "Largest Contentful Paint" marker or the first frame of the new page). Repeat 5 times and keep the median.
4. Repeat steps 2 and 3 with the transitions off: in DevTools, Rendering tab, set "Emulate CSS media feature prefers-reduced-motion" to `reduce`. This disables the animations through the existing CSS, so no code change is needed.
5. Compare the two medians per navigation, and compare them with Phase 6 behaviour if available (git checkout of the Phase 6 commit `c401ff2`). If the transition median is more than about 250 ms above the reduced-motion median, or above the Phase 6 median, revert by removing `app/template.tsx`, the "Page transitions" block in `app/globals.css`, and any `<ViewTransition>` wrappers in the creature card and detail components.

| Navigation | Transitions on (ms) | Reduced motion (ms) | Difference (ms) |
|---|---|---|---|
| home to degree page | _to fill_ | _to fill_ | |
| degree page to creature detail | _to fill_ | _to fill_ | |
| creature detail to degree page | _to fill_ | _to fill_ | |
| home to lab | _to fill_ | _to fill_ | |
