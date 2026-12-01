# Tasks: Phase 2 - Supabase data and votes

- [x] 1. Add environment handling: .env.example, confirm .env.local is gitignored,
        and a small module that reads and checks the public variables.
- [x] 2. Install @supabase/supabase-js and @supabase/ssr and create the server and client helpers.
- [x] 3. Write the SQL migration for all tables from the design.
- [x] 4. Add to the migration: Row Level Security policies, the vote totals view or function,
        the status trigger, and the vote_threshold setting.
- [x] 5. Write scripts/seed.ts with validation and idempotent upserts, plus an `npm run seed` script.
- [x] 6. Refactor the home page, degree feed and creature detail to read from Supabase.
- [x] 7. Add the anonymous session bootstrap.
- [x] 8. Build VoteButton with optimistic update, revert on error and a short error message.
- [x] 9. Show vote totals, "you voted" state and progress toward the threshold on cards and detail.
- [x] 10. Implement statusForVotes in lib/status.ts with unit tests for the threshold boundaries
         and for stitching and alive never changing.
- [x] 11. Add a short README section: how to set up Supabase, run the migration, run the seed and start the app.
