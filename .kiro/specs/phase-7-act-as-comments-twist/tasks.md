# Tasks: Phase 7

After each top-level task: `npm run build`, `npm test`, commit, mark. If a task needs a terminal command you cannot run (migrations, env vars), say so in the chat and list the exact command, instead of waiting.

- [x] 1. Act as
  - [x] 1.1 Migration `act_as` function; tell me to run it in the Supabase SQL editor. _Req 1.2, 1.3_
  - [x] 1.2 `actAs` server action, `ActAsSelect` in TopBar and mobile menu, first-visit banner. _Req 1.1, 1.2, 1.7_
  - [x] 1.3 Make every author action re-check the role on the server; unit tests. _Req 1.3_
  - [x] 1.4 "Reset my demo identity"; hide sign-in and invite flows behind `ENABLE_ACCOUNTS`. _Req 1.5, 1.6_
- [x] 2. Pairs and twist
  - [x] 2.1 Exactly 2 associations in schema, server and data; vote threshold 2; convert seed and demo creatures. _Req 2_
  - [x] 2.1.1 Render legacy 3-association creatures with only the first two colours and badges in the drawing, stitching animation and badges (`displayAssociations`); unit test. _Req 2.2, 2.5_
  - [x] 2.2 New prompt with association profiles; output schema with `twist`, `fromYourIdea`, `contributions`; `tooLiteral` check; tests. _Req 3.1–3.4, 3.7_
  - [x] 2.3 Migration for the new creature fields; `TwistBox` and contributions on the detail page. _Req 3.5_
  - [x] 2.4 Demo vault twist table per category pair. _Req 3.6_
  - [x] 2.4.1 Demo vault differentiation: vary title, summary, topic and contributions, check against the idea and other demo creatures of the same category pair; unit tests. _Req 3.8_
- [x] 3. Checkpoint: build, deploy preview, run QA sections "Act as" and "Lab".
- [x] 4. Comments
  - [x] 4.1 Migration `comments`, RLS, `post_next_step`, `hide_comment`. _Req 4.8_
  - [x] 4.2 Alias generator; server actions with validation, word filter and rate limit. _Req 4.2–4.4_
  - [x] 4.3 `Comments`, `CommentForm`, `CommentItem`; next steps pinned and highlighted; hide for authors. _Req 4.1, 4.5, 4.6_
  - [x] 4.4 Comment count on cards (grouped query) and summary on detail. _Req 4.7_
- [x] 5. Association profiles: replace `data/associations.json`, types, `/associations` and `/associations/[id]`, picker popover. _Req 5_
- [x] 6. Pickers and author grid. _Req 6_
- [x] 7. Page transitions with `TLink` and `ViewTransitions`; shared creature art; measure timings. _Req 7_
- [x] 8. Themes and contrast script. _Req 8_
- [~] 9. QA: run `docs/qa-phase7.md` on the deployed URL; log failures. _Req 9_

## Cut order if short on time
Drop first: 8 (themes beyond the current one), then the shared art morph in 7, then the picker popover in 5.
Never cut: 1, 2, 4.
