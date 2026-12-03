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

## After (task 2.6)

_Not measured yet._
