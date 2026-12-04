# QA checklist (phases 1 to 6)
Run on the deployed URL, in a private window, before submitting. Tick each item. Log failures in `docs/known-issues.md`.

Run 1 (2026-12-03) on https://frankencampus.vercel.app, headless Chromium (fresh context, no cookies), read-only against production: no votes, lab requests, sign-ins or other writes were made. Items that need a write, a login, a secret code or a person looking at the screen are left unticked and listed under "Still to verify by hand" at the end.

## Core flow
- [x] The home page shows degrees; choosing one shows its creatures. _Live: home lists 4 degrees, `/degrees/computer-engineering` lists its creatures._
- [ ] A student can vote once per creature and cannot vote twice. _Needs a live vote (write). Code: `votes` has RLS and the vote button toggles; not exercised live._
- [ ] A creature moves to Voted when it reaches the vote threshold. _Rule covered by `lib/status.test.ts` and the DB trigger; a live threshold crossing was not exercised._
- [ ] An association author sees their panel and can stitch; a student cannot reach it. _Student half verified live: `/author` redirects to sign-in and "Approve and stitch" shows a locked tooltip. Author half needs a login._
- [ ] A creature ends as Alive after stitching. _Alive creatures exist live (Law 1, Robotics 2) but stitching itself needs an author login._
- [ ] An invite code makes the user an author; a wrong code is refused. _Needs an invite code (never used here)._

## Lab and guardrails
- [ ] The lab returns a creature using exactly the chosen associations. _Needs a real Bedrock request._
- [x] An offensive word is stopped before the model is called. _Equivalent check: in `app/api/lab/route.ts` `containsBlockedWord(topic)` runs (line ~315) before `callBedrock` (line ~386); `lib/lab.test.ts` passes. Not sent live._
- [ ] A harmful or off-topic text is refused kindly and saves nothing. _Depends on the model output check; needs a live request._
- [x] The fourth attempt of a friend in a day is blocked with the reset time. _Equivalent check: `lib/limits.test.ts` (3 used = blocked, reset label in Europe/Madrid) and live `GET /api/lab` returns limit 3 for a friend. The fourth live attempt was not made._
- [ ] With the AWS key broken on purpose, a clear banner and demo mode appear. _A local run would still write to the production database; `lib/lab-errors.test.ts` and `LabBanner.test.tsx` pass. Verify by hand._
- [ ] Ten consecutive real requests return valid JSON. _Not run: needs 10 real Bedrock requests and database writes._
- [ ] A judge code raises the limit to 30 per day; a wrong code does not. _Wrong code verified live (`GET /api/lab` with a bad code: `codeInvalid:true`, limit 3). The right code was not used; `lib/limits.test.ts` covers 30._

## Phase 5 and 6 items
- [x] Every page has the menu, role badge and breadcrumbs. _Live at 360 px: `/creatures`, `/degrees/law`, `/creatures/<id>`, `/lab`, `/author/sign-in` have all three. Home is the root and has no breadcrumbs by design (Req 3.2: inner pages). The 404 page has menu and badge but no breadcrumbs (see known issues)._
- [x] Every stage shows its tooltip on hover and with the keyboard. _Live: the role badge, the four stepper stages and the locked "Approve and stitch" all showed their tooltip on hover and on focus._
- [x] No real association name and no real university name or acronym in the UI or repository. _`node scripts/check-forbidden.mjs` OK; the same terms, whole-word, found nothing in the text of 10 live pages (the two skipped terms are fictional words)._
- [x] The same creature id gives the same drawing on two devices. _Live: `/creatures/sourdough-sorting` SVG is byte-identical in a desktop and a mobile-UA context; `lib/creature.test.ts` passes._
- [x] Empty, loading, error and limit states show themed messages. _Live: themed 404 page and creature-not-found. Empty, error (`app/error.tsx`), skeleton and limit banner checked in code and by `Skeleton.test.tsx`, `LabBanner.test.tsx`; the error and limit states were not triggered live._
- [ ] Credits widget opens, closes and its links point to the right profiles. _Opens with the button and closes with Escape (verified live). The four links (javitech.co, LinkedIn, AWS Builder Center, GitHub repo) need your eye on whether they are the right profiles._
- [ ] The tour appears once, can be skipped and can be restarted. _No tour exists (task 10 not done). Logged in `docs/known-issues.md`._

## Speed, access and security
- [x] Main content visible in under 1.5 s on a warm load; query times in the logs. _Live, warm, Chromium LCP: home 68 ms, creatures 46 ms, lab 69 ms, degree list ~370 to 720 ms, creature detail ~730 to 930 ms. `Server-Timing` headers carry the `db.*` query times._
- [x] Works at 360 px wide and with the keyboard only. _360 px: no horizontal scroll on 7 pages, menu button toggles. Keyboard: Tab walks the nav, badge, bell, lab form fields and credits button in a sensible order._
- [x] No secret in the page source, network tab or repository. _No `sb_secret_`, service-role, AWS or judge-code strings in the live HTML or JS chunks (only the Supabase library's own prefix check); `.env*` is git-ignored and no key-shaped string was found in git history._
- [ ] Tables have RLS and a signed-out request cannot write. _Migrations enable RLS on every table and revoke writes from anon (checked by reading `supabase/migrations`). A live anonymous write attempt was not made. Verify by hand._
- [x] `npm run build` passes and the deployed URL works in a private window. _Build passes locally; all 378 unit tests pass; `/api/health` returns `{"ok":true,"status":"ok",...}`; pages load in a fresh cookie-less browser context._

## Phase 7
- [ ] Every item in `docs/qa-phase7.md` passes (pairs, topic and contributions, legacy badge, log out, pickers, author grid, 9 themes, page transitions). _Automated [A] items pass; browser [M] items are still open. See that file._

## Still to verify by hand
Phase 7 [M] items in `docs/qa-phase7.md`;
Vote once and try twice; threshold crossing; author login and stitch; invite code (right and wrong); real lab request with the chosen associations; harmful text refusal; fourth friend attempt; broken AWS key banner and demo mode; ten consecutive requests; right judge code (30 per day); credits link targets; anonymous write attempt against Supabase; onboarding tour (not built).
