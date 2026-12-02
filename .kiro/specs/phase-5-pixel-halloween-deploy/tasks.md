# Tasks: Phase 5

Build in order. Each task ends with a manual check.

- [x] 1. Switch `lib/bedrock.ts` to the two model variables; add retry, fallback and typed errors. Check: break the main model id on purpose and see the fallback answer. _Requirements 1.1, 1.2, 1.3_
- [x] 2. Add the `rejected` field to the schema and handle it. Check: send an offensive prompt and see the friendly refusal. _Requirements 1.5_
- [x] 3. Run 10 real creatures against Nova 2 Lite and compare with Nova Pro. Check: valid JSON every time, acceptable Spanish, no quota errors. Choose the main model from the result. _Requirements 1.2_
- [x] 4. Build the error banner and demo mode. Check: break the AWS key locally and see the banner and a demo creature. _Requirements 1.3, 2.1, 2.2, 2.3_
- [x] 5. Implement the three limit tiers and the judge code. Check: friends stop at 3, a judge with the code continues, the global cap stops everyone. _Requirements 3.1–3.5_
- [x] 6. Write `lib/sprite.ts` with tests, then `CreatureSprite`. Check: same id gives the same sprite, symmetric, readable in the dark theme. _Requirements 4.1–4.5_
- [x] 7. Apply the Halloween theme, badges and alive animation. Check: reduced motion removes movement; contrast is at least 4.5:1. _Requirements 5.1–5.4_
- [x] 8. Add the themed empty, loading and error states. Check: go through each row of the states table. _Requirements 5.5_
- [x] 9. Add the credits widget from `../credits-widget/`. Check: its acceptance criteria. _Cut first if short on time_
- [x] 10. Deploy to Vercel in `iad1` with server-only variables and the IAM policy. Check: open the public URL in a private window and create a creature. _Requirements 6.1–6.5_
- [x] 11. Add the GitHub Actions keep-alive and the uptime monitor. Check: run the workflow by hand, then force an error and see it fail. _Requirements 7.1–7.3_
- [x] 12. Final pass: README, MIT license, `.kiro` committed, no secrets, fictional names only, full run-through on a phone.

**Cut order if time runs short:** task 9, then the alive animation in task 7, then the uptime monitor in task 11. Never cut tasks 1, 4, 6 and 10.
