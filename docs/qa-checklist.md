# QA checklist (phases 1 to 6)

Run on the deployed URL, in a private window, before submitting. Tick each item. Log failures in `docs/known-issues.md`.

## Core flow
- [ ] The home page shows degrees; choosing one shows its creatures.
- [ ] A student can vote once per creature and cannot vote twice.
- [ ] A creature moves to Voted when it reaches the vote threshold.
- [ ] An association author sees their panel and can stitch; a student cannot reach it.
- [ ] A creature ends as Alive after stitching.
- [ ] An invite code makes the user an author; a wrong code is refused.

## Lab and guardrails
- [ ] The lab returns a creature using exactly the chosen associations.
- [ ] An offensive word is stopped before the model is called.
- [ ] A harmful or off-topic text is refused kindly and saves nothing.
- [ ] The fourth attempt of a friend in a day is blocked with the reset time.
- [ ] With the AWS key broken on purpose, a clear banner and demo mode appear.
- [ ] Ten consecutive real requests return valid JSON.
- [ ] A judge code raises the limit to 30 per day; a wrong code does not.

## Phase 5 and 6 items
- [ ] Every page has the menu, role badge and breadcrumbs.
- [ ] Every stage shows its tooltip on hover and with the keyboard.
- [ ] No real association name and no real university name or acronym in the UI or repository.
- [ ] The same creature id gives the same drawing on two devices.
- [ ] Empty, loading, error and limit states show themed messages.
- [ ] Credits widget opens, closes and its links point to the right profiles.
- [ ] The tour appears once, can be skipped and can be restarted.

## Speed, access and security
- [ ] Main content visible in under 1.5 s on a warm load; query times in the logs.
- [ ] Works at 360 px wide and with the keyboard only.
- [ ] No secret in the page source, network tab or repository.
- [ ] Tables have RLS and a signed-out request cannot write.
- [ ] `npm run build` passes and the deployed URL works in a private window.
