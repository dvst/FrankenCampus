-- Phase 8 (task 3.2): lab suggestion sets.
--
-- One row per press of "Suggest": the 3 suggestions returned to the student
-- (payload), in the active language, valid for 1 hour. Task 3.3 picks one
-- (picked_index, used_at) and publishes it as a Proposed creature; the other
-- two are discarded with the row.
--
-- RLS is on. Clients can only read their own rows; every write goes through
-- the server with the service role (like lab_attempts and the lab's creature
-- inserts), so there is no insert, update or delete policy.
-- Idempotent: safe to run again. Run in the Supabase SQL editor.
create table if not exists public.lab_suggestions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  locale       text not null check (locale in ('en', 'es')),
  idea         text,
  degree_id    text references public.degrees (id),
  payload      jsonb not null,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default (now() + interval '1 hour'),
  used_at      timestamptz,
  picked_index smallint check (picked_index between 0 and 2),
  -- A set is picked once: both fields are set together or not at all.
  constraint lab_suggestions_pick_fields check ((used_at is null) = (picked_index is null))
);

create index if not exists lab_suggestions_user_created_idx
  on public.lab_suggestions (user_id, created_at desc);

alter table public.lab_suggestions enable row level security;

drop policy if exists "read own suggestions" on public.lab_suggestions;
create policy "read own suggestions" on public.lab_suggestions
  for select to authenticated using (user_id = auth.uid());

-- Defense in depth: clients can only read (their own rows, through RLS).
revoke all on public.lab_suggestions from public, anon, authenticated;
grant select on public.lab_suggestions to authenticated;

-- Check:
--   select column_name, data_type from information_schema.columns
--     where table_schema = 'public' and table_name = 'lab_suggestions' order by ordinal_position;
--   select policyname, cmd from pg_policies where tablename = 'lab_suggestions';
--   select relrowsecurity from pg_class where oid = 'public.lab_suggestions'::regclass;
