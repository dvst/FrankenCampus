# Tasks: Phase 4 - Student lab (reduced scope)

- [x] 1. Write the third SQL migration (lab_attempts, creature_reports, creatures.hidden, the hide trigger,
        check_lab_limits) with RLS and idempotent statements.
- [x] 2. Write lib/lab.ts with containsBlockedWord, validateTopic, validateSelection and validateModelOutput, plus unit tests.
- [x] 3. Install @aws-sdk/client-bedrock-runtime and write lib/bedrock.ts, which calls the model once and returns the raw text.
- [x] 4. Write the /api/lab route handler following the request flow in the design.
- [x] 5. Build the /lab page with the selector, topic box, remaining-attempts indicator and result message.
- [x] 6. Add the Report button on the creature detail page, with the one-report-per-user rule.
- [x] 7. Filter hidden creatures out of the feed and the detail page.
- [x] 8. Update the README with the AWS setup and the budget alert.
