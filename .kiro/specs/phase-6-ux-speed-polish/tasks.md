# Tasks: Phase 6

Work in order. After each top-level task: run `npm run build`, commit, and mark it. If a task needs a terminal command you cannot run, say so in the chat instead of waiting.

- [x] 1. Baseline and observability
  - [x] 1.1 Add `lib/timing.ts`, log each Supabase query, add the `Server-Timing` header. _Req 1.9_
  - [x] 1.2 Add Vercel Analytics and Speed Insights to the root layout. _Req 10.1_
  - [x] 1.3 Measure home, creatures, detail and lab; write the "before" table in `docs/perf-notes.md`. _Req 1.10_
- [x] 2. Static data and server rendering
  - [x] 2.1 Create `data/degrees.json`; import `data/associations.json`; remove their Supabase reads and client fetch. _Req 1.1, 1.2_
  - [x] 2.2 Parallelise independent queries with `Promise.all`. _Req 1.3_
  - [x] 2.3 Make the anonymous session non-blocking; await only in vote/create. _Req 1.4_
  - [x] 2.4 Cache creature lists (30 s) with tag revalidation on writes. _Req 1.5_
  - [x] 2.5 Add the indexes migration; confirm `iad1` in `vercel.json`; add skeletons. _Req 1.6–1.8_
  - [x] 2.6 Measure again and fill the "after" table. _Req 1.10_
- [x] 3. Association names
  - [x] 3.1 Replace names everywhere (UI, seed, demo, lab prompt) using `data/associations.json`; make sure the seed and database hold none of the previous names (a migration is optional). _Req 2.1, 2.4_
  - [x] 3.2 Run `node scripts/check-forbidden.mjs` (with `scripts/forbidden-terms.txt` supplied locally; the script fails if it is missing); fix every hit. _Req 2.2, 11.4–11.6_
- [x] 4. Navigation and roles
  - [x] 4.1 `TopBar`, `Breadcrumbs`, mobile menu, themed 404 with the bar. _Req 3_
  - [x] 4.2 `lib/role.ts` and `RoleBadge` with tooltip; hide/disable actions by role; re-check in server actions. _Req 4_
- [x] 5. Status stepper
  - [x] 5.1 `StatusStepper` with tooltips and icon plus label on cards and detail; "What can I do now?" line on the detail page only. _Req 5_
- [x] 6. Lab resilience and limits
  - [x] 6.1 Bedrock Converse client with one main-model retry, then fallback model only if the retry fails. _Req 6.1, 6.2, 6.9, 6.10_
  - [x] 6.2 Zod schema, `rejected`, selection check, word filter, delimited input. _Req 6.3, 6.4_
  - [x] 6.3 Typed errors and `LabBanner` (error banner per code plus a themed success status banner); demo mode data. _Req 6.5, 6.6, 6.11_
  - [x] 6.4 Limits: user 3/day, judge 30/day by code, global cap; `.env.example` without values. _Req 6.7, 6.8_
  - [x] 6.5 Unit tests for schema, limits and filter.
- [~] 7. Checkpoint: build passes, deploy to preview, run QA sections "Core flow" and "Lab and guardrails" in `docs/qa-checklist.md`.
- [x] 8. Comic theme
  - [x] 8.1 CSS variables, utilities, fonts, contrast check. _Req 7.1, 7.2, 7.5_
  - [x] 8.2 Centralise microcopy in `lib/copy.ts`; themed empty/loading/error/limit states. _Req 7.3, 7.6_
  - [x] 8.3 Key-moment motion with reduced-motion support. _Req 7.4_
- [x] 9. Creatures
  - [x] 9.1 `creature-parts.ts`, `creature.ts` (deterministic), `Creature.tsx`; remove the pixel sprite; unit test determinism. _Req 8.1–8.3, 8.5_
  - [x] 9.2 `StitchingAnimation` shown while the lab generates; static final composition with reduced motion. _Req 8.4, 8.6_
- [~] 10. Onboarding tour per role with skip, remember and relaunch. _Req 9_
- [x] 11. Keep-alive
  - [x] 11.1 `/api/health` route reading two tables; `.github/workflows/keepalive.yml`; the workflow must fail the run if the ping or a read fails. _Req 10.2, 10.4_
  - [x] 11.2 README section on timing logs and the Supabase advisor. _Req 10.3_
- [~] 12. QA pass
  - [-] 12.1 Run every item of `docs/qa-checklist.md` on the deployed URL; tick or log failures in `docs/known-issues.md`. _Req 11.1, 11.2_
  - [~] 12.2 Final `npm run build`, forbidden-terms check, private-window test. _Req 11.3, 11.4_

## Cut order if short on time
Drop first: 10 (tour), then the stitching animation in 9.2, then microcopy polish in 8.2.
Never cut: 2, 3, 4, 5, 6.
Freeze all changes Friday at 18:00 Spain; only fix blocking bugs after that.
