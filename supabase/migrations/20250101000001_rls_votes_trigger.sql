-- Phase 2 (task 4): Row Level Security, vote totals view, status trigger.
-- The vote_threshold setting (default 5) is inserted in 20250101000000_create_tables.sql;
-- repeated here with "on conflict do nothing" so this migration is self-sufficient.

insert into public.app_settings (key, value)
values ('vote_threshold', '5')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Row Level Security: enabled on every table.
-- With RLS on and no INSERT/UPDATE/DELETE policy, only the service role
-- (which bypasses RLS) can write content tables.
-- ---------------------------------------------------------------------------
alter table public.associations          enable row level security;
alter table public.degrees               enable row level security;
alter table public.courses               enable row level security;
alter table public.creatures             enable row level security;
alter table public.creature_degrees      enable row level security;
alter table public.creature_associations enable row level security;
alter table public.app_settings          enable row level security;
alter table public.votes                 enable row level security;

-- Public read on content tables and settings.
drop policy if exists "associations are public" on public.associations;
create policy "associations are public" on public.associations
  for select to anon, authenticated using (true);

drop policy if exists "degrees are public" on public.degrees;
create policy "degrees are public" on public.degrees
  for select to anon, authenticated using (true);

drop policy if exists "courses are public" on public.courses;
create policy "courses are public" on public.courses
  for select to anon, authenticated using (true);

drop policy if exists "creatures are public" on public.creatures;
create policy "creatures are public" on public.creatures
  for select to anon, authenticated using (true);

drop policy if exists "creature_degrees are public" on public.creature_degrees;
create policy "creature_degrees are public" on public.creature_degrees
  for select to anon, authenticated using (true);

drop policy if exists "creature_associations are public" on public.creature_associations;
create policy "creature_associations are public" on public.creature_associations
  for select to anon, authenticated using (true);

drop policy if exists "app_settings are public" on public.app_settings;
create policy "app_settings are public" on public.app_settings
  for select to anon, authenticated using (true);

-- Votes: owner-only SELECT, INSERT and DELETE. No UPDATE policy exists.
drop policy if exists "users read own votes" on public.votes;
create policy "users read own votes" on public.votes
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "users insert own votes" on public.votes;
create policy "users insert own votes" on public.votes
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "users delete own votes" on public.votes;
create policy "users delete own votes" on public.votes
  for delete to authenticated using (auth.uid() = user_id);

-- Defense in depth: also remove the UPDATE privilege on votes.
revoke update on public.votes from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Vote totals: one row per creature (zero included), no user ids.
-- Plain view (security_invoker off) runs with the owner's rights, so it can
-- count all votes even though votes is owner-only under RLS.
-- ---------------------------------------------------------------------------
create or replace view public.creature_vote_totals
with (security_invoker = false) as
select
  c.id as creature_id,
  count(v.creature_id)::int as vote_count
from public.creatures c
left join public.votes v on v.creature_id = c.id
group by c.id;

revoke all on public.creature_vote_totals from public;
grant select on public.creature_vote_totals to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Status trigger: proposed <-> voted based on the threshold in app_settings.
-- SECURITY DEFINER so it can update creatures despite RLS; search_path is
-- fixed and empty, so every object is schema-qualified.
-- Rows with status stitching or alive are never touched.
-- ---------------------------------------------------------------------------
create or replace function public.apply_vote_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id text;
  threshold int;
  total     int;
begin
  if tg_op = 'DELETE' then
    target_id := old.creature_id;
  else
    target_id := new.creature_id;
  end if;

  select s.value::int into threshold
  from public.app_settings s
  where s.key = 'vote_threshold';

  if threshold is null then
    threshold := 5;
  end if;

  select count(*)::int into total
  from public.votes v
  where v.creature_id = target_id;

  if total >= threshold then
    update public.creatures
       set status = 'voted'
     where id = target_id and status = 'proposed';
  else
    update public.creatures
       set status = 'proposed'
     where id = target_id and status = 'voted';
  end if;

  return null;
end;
$$;

revoke all on function public.apply_vote_status() from public, anon, authenticated;

drop trigger if exists votes_apply_status on public.votes;
create trigger votes_apply_status
  after insert or delete on public.votes
  for each row execute function public.apply_vote_status();
