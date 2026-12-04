# Tasks: Phase 8

After each top-level task: `npm run build`, `npm test`, commit, mark. If a task needs something you cannot run (migrations, env vars, Supabase SQL editor), stop and tell me the exact command or SQL in the chat instead of waiting silently.

- [x] 1. Limits from environment variables (`LAB_DAILY_LIMIT`=10, `LAB_JUDGE_DAILY_LIMIT`=30, `DAILY_GLOBAL_CAP`=200), remaining attempts shown, `.env.example` and README. _Req 10_
- [x] 2. Personas
  - [x] 2.1 Migration `demo_personas` and `act_as(p_association, p_degree)`; tell me to run it. _Req 6.3_
  - [x] 2.2 Persona list (students per degree + authors), `getPersona()`, `PersonaPill`. _Req 6.1, 6.2_
  - [x] 2.3 Comments record the persona (server side); new labels; tests. _Req 7_
- [x] 3. Lab suggestions
  - [x] 3.1 Degree from the student persona; idea box and "Suggest". _Req 9.1, 9.2_
  - [x] 3.2 Suggestions prompt, schema and checks; `lab_suggestions` table; demo vault with 3 pairs; tests. _Req 9.3, 9.4, 9.9_
  - [x] 3.3 Comparison UI, pick, publish, manual flow link; one attempt per Suggest. _Req 9.5–9.7_
- [x] 4. Stitching actions on the creature page with `CreatureDecision`. _Req 8_
- [~] 5. Checkpoint: deploy preview, run QA sections "Personas", "Lab" and "Creature page".
- [ ] 6. English and Spanish
  - [~] 6.1 Locale detection, dictionaries, `getT`/`useT`, switcher, `<html lang>`, key-parity test. _Req 5.2, 5.5, 5.6_
  - [~] 6.2 Translate all UI strings and microcopy. _Req 5.1_
  - [~] 6.3 Localised associations and degrees from the provided files; creatures `i18n` column; seed in Spanish; translation on pick. _Req 5.1, 5.3, 9.8_
- [~] 7. Living creatures: status classes, needle and spark parts, CSS animations, off-screen pause, reduced motion. _Req 4_
- [~] 8. Lean top bar, menu with theme/language/tour/reset, toast banner; theme picker closes on select. _Req 2, 3_
- [~] 9. Degree identity chips everywhere. _Req 1_
- [~] 10. Association search and interest chips. _Req 11_
- [~] 11. Association profile page (three columns, stats, dot matrix, tabs, decisions). _Req 12_
- [~] 12. QA: run `docs/qa-phase8.md` on the deployed URL; log failures. _Req 13_

## Cut order if short on time
Drop first: the dot matrix in 11 (keep score and health numbers), then off-screen pause in 7, then type-ahead in the persona list.
Never cut: 1, 2, 3, 4.
