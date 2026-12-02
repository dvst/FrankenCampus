# Tasks: credits widget and celebration messages

- [ ] 1. Create `lib/credits.config.ts` with the signature, links and timing. _Requirements 1.1–1.4_
- [ ] 2. Build `CreditsWidget` with the fixed button and the card. Check: keyboard only, at 360 px wide it does not cover a primary button. _Requirements 2.1–2.4, 3.1, 3.2_
- [ ] 3. Add the attention animation with the timer and the stop rules. Check: reduced motion removes it; it stops after the card is opened. _Requirements 4.1–4.4_
- [ ] 4. Build `CelebrationMessage` and `useOncePerSession`. Check: a second message in the same session is not shown. _Requirements 5.1–5.3_
- [ ] 5. Wire the three moments: creature alive, proposal approved, creature saved. Check: none appear on error or demo states. _Requirements 5.2, 5.4, 5.5_
- [ ] 6. Write the tests from the design, then run `npm run build`. _Requirements 6.1, 6.2_

**Note:** this spec is cut first if time runs short. Keep the links in the config so the footer signature can still ship alone.
