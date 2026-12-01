# Tasks: Phase 3 - Association panel and stitching

- [x] 1. Write the second SQL migration with the four new tables and their RLS policies.
- [x] 2. Add the link_author, respond_to_creature and recompute_creature_status functions.
- [x] 3. Add the notification inserts to recompute_creature_status.
- [x] 4. Extend the seed script to hash invite codes from a gitignored file and insert association_invites.
- [x] 5. Write lib/stitching.ts with nextStatus and unit tests for every rule in Requirement 4.
- [x] 6. Build the author sign-in page with email and password.
- [x] 7. Build the /author panel: creature list per association, status, vote count and other associations' states.
- [x] 8. Build the link-association form that calls link_author, with a clear error for a wrong code.
- [x] 9. Build Accept and Decline buttons that call respond_to_creature, with optimistic update and revert on error.
- [x] 10. Build the NotificationBell with unread count, list and mark-as-read.
- [x] 11. Add the four-step status stepper to the creature detail page.
- [x] 12. Update the README with the new migration, the gitignored invite file and how to create demo authors.
