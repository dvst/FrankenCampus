# Design: Phase 3 - Association panel and stitching

## New tables (second SQL migration in /supabase/migrations)
association_authors(user_id uuid references auth.users, association_id text references associations,
                    primary key (user_id, association_id))
association_invites(association_id text primary key references associations, code_hash text)
  -- store a hash of the code, not the code itself
association_responses(creature_id text references creatures, association_id text references associations,
                      decision text check in (accepted, declined),
                      created_at timestamptz default now(),
                      primary key (creature_id, association_id))
notifications(id uuid default gen_random_uuid() primary key,
              user_id uuid references auth.users, creature_id text references creatures,
              message text, read boolean default false, created_at timestamptz default now())

## Functions (SECURITY DEFINER, with a fixed search_path)
- link_author(code text, association_id text): checks the code against association_invites.code_hash,
  inserts into association_authors for auth.uid(). Returns true or false.
- respond_to_creature(creature_id text, association_id text, decision text): checks membership and
  creature status, writes association_responses, then calls recompute_creature_status.
- recompute_creature_status(creature_id text): applies the rules in Requirement 4 and creates the notifications.

The browser calls these functions through RPC. It never writes status directly.

## Status rules in code
lib/stitching.ts exports nextStatus(currentStatus, responses, associationIds), a pure function
mirroring the database logic. Unit tests cover: first acceptance to stitching, all accepted to alive,
a decline back to voted, and alive never changing.

## Row Level Security
- association_authors: select only where user_id = auth.uid().
- association_invites: no policies, so no client access at all.
- association_responses: select and insert only where the user is a member of the association.
  No update or delete from the client.
- notifications: select and update (read flag) only where user_id = auth.uid().
- The anonymous-user case is covered by requiring a membership row, which anonymous users never get.

## Frontend
- /author/sign-in: email and password form.
- /author: panel with the creature list, the link-association form (invite code), and Accept and Decline buttons.
- NotificationBell in the header: unread count and a dropdown list.
- Students see status changes on the creature detail page: a simple stepper Proposed, Voted, Stitching, Alive.

## Seed additions
association_invites is seeded by hand from a file that is listed in .gitignore, so invite codes never
enter the repository. The seed script hashes each code before inserting it.
