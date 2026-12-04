-- Phase 8 (task 11, requirement 12): numbers for the association profile page.
--
-- 1. creatures.voted_at: when the creature last reached Voted from Proposed.
--    Set by a BEFORE trigger on creatures, so it follows every path that
--    changes the status: the vote trigger (apply_vote_status, proposed <->
--    voted), the seed script and recompute_creature_status. A creature that
--    falls back to Proposed (a vote removed) loses it; a decline that sends a
--    Stitching creature back to Voted keeps the original time.
--    Existing creatures past Proposed get their created_at as an
--    approximation, so the health numbers are not empty after the migration.
--
-- 2. association_activity(p_association): one row per visible creature of
--    the association with its status and timestamps, this association's
--    answer and the answer state of every association of the pair. One call
--    gives every number on the page (requirement 12.3). It returns no user
--    ids and no authors; the answer states are already public through
--    creature_answers() (migration 19). association_responses RLS is
--    unchanged and respond_to_creature() is still the only write path.
--
-- Idempotent: safe to run again. Run in the Supabase SQL editor.

alter table public.creatures
  add column if not exists voted_at timestamptz;

update public.creatures
set voted_at = created_at
where voted_at is null
  and status in ('voted', 'stitching', 'alive');

create or replace function public.creatures_set_voted_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'proposed' then
    new.voted_at := null;
  elsif tg_op = 'INSERT' then
    new.voted_at := coalesce(new.voted_at, new.created_at, now());
  elsif old.status = 'proposed' then
    new.voted_at := now();
  elsif new.voted_at is null then
    new.voted_at := coalesce(old.voted_at, now());
  end if;
  return new;
end;
$$;

revoke all on function public.creatures_set_voted_at() from public, anon, authenticated;

drop trigger if exists creatures_voted_at on public.creatures;
create trigger creatures_voted_at
  before insert or update of status on public.creatures
  for each row execute function public.creatures_set_voted_at();

create or replace function public.association_activity(p_association text)
returns table (
  creature_id  text,
  status       text,
  created_at   timestamptz,
  voted_at     timestamptz,
  stitching_at timestamptz,
  alive_at     timestamptz,
  decision     text,
  answered_at  timestamptz,
  answers      jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id,
         c.status,
         c.created_at,
         c.voted_at,
         case when c.status in ('stitching', 'alive') then acc.first_accept end,
         case when c.status = 'alive' then acc.last_accept end,
         own.decision,
         own.created_at,
         coalesce(pair.answers, '{}'::jsonb)
  from public.creature_associations ca
  join public.creatures c on c.id = ca.creature_id and c.hidden = false
  left join public.association_responses own
    on own.creature_id = ca.creature_id and own.association_id = ca.association_id
  left join lateral (
    select min(r.created_at) filter (where r.decision = 'accepted') as first_accept,
           max(r.created_at) filter (where r.decision = 'accepted') as last_accept
    from public.association_responses r
    where r.creature_id = c.id
  ) acc on true
  left join lateral (
    select jsonb_object_agg(x.association_id, coalesce(r.decision, 'pending')) as answers
    from public.creature_associations x
    left join public.association_responses r
      on r.creature_id = x.creature_id and r.association_id = x.association_id
    where x.creature_id = c.id
  ) pair on true
  where ca.association_id = p_association
  order by c.created_at, c.id;
$$;

revoke all on function public.association_activity(text) from public;
grant execute on function public.association_activity(text) to anon, authenticated;

-- Check:
--   select column_name from information_schema.columns
--     where table_schema = 'public' and table_name = 'creatures' and column_name = 'voted_at';
--   select * from public.association_activity('ghoul');
