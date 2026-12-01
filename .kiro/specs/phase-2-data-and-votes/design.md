# Design: Phase 2 - Supabase data and votes

## Stack additions
@supabase/supabase-js and @supabase/ssr. Server components read data.
A client component handles voting.

## Environment variables
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY   (seed script only, never imported by app code)

## Tables (SQL migration in /supabase/migrations)
associations(id text pk, display_name text, theme text, campus text, color text,
             matchable boolean default true)
degrees(id text pk, name text, campus text)
courses(id text pk, degree_id text references degrees, name text, topics text[])
creatures(id text pk, title text, summary text,
          format text check in (workshop, hackathon, mock-trial, talk),
          topic text,
          status text check in (proposed, voted, stitching, alive) default 'proposed',
          created_at timestamptz default now())
creature_degrees(creature_id, degree_id, primary key on both)
creature_associations(creature_id, association_id, primary key on both)
votes(user_id uuid references auth.users, creature_id references creatures,
      created_at timestamptz default now(), primary key (user_id, creature_id))
app_settings(key text pk, value text)   -- row: vote_threshold = 5

There is no column that stores the real name of any association. The public
repository contains only fictional names.

## Vote totals
A view or function exposes the vote count per creature to all users without
exposing user ids. Votes themselves are only readable by their owner.

## Status trigger
An AFTER INSERT OR DELETE trigger on votes recomputes the creature's vote count and
applies the status rules from Requirement 5. It only touches rows whose status is
"proposed" or "voted".

## Row Level Security
- Public SELECT on associations, degrees, courses, creatures, creature_degrees,
  creature_associations and app_settings. No public writes.
- votes: SELECT, INSERT and DELETE only where auth.uid() = user_id. No UPDATE.

## Frontend
- lib/supabase/server.ts and lib/supabase/client.ts
- Session bootstrap: on first load, if there is no session, call
  signInAnonymously() on the client.
- VoteButton (client component): toggles the vote, updates optimistically,
  reverts on error.
- Pure function statusForVotes(voteCount, threshold, currentStatus) in lib/status.ts,
  mirroring the database rule, used by the UI for the progress text and covered by unit tests.

## Seed script
scripts/seed.ts, run with `npm run seed`. Reads /data/*.json, validates,
then upserts into every table using the service role key.
