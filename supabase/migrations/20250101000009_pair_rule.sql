-- Phase 7 (task 1.1): every new creature combines exactly 2 associations.
--
-- Creatures that already exist with any other association count are "legacy":
-- they are flagged, stay readable and keep their rows (no data is deleted or
-- changed). A trigger stops any creature that is not legacy from getting a
-- third association. A creature with 0 or 1 links is only a creature in the
-- middle of being saved (the lab inserts both links in one statement).
-- RLS is untouched: creature_associations still has a select-only policy, so
-- only the service role can insert.
-- Idempotent: safe to run again.

alter table public.creatures
  add column if not exists legacy boolean not null default false;

-- Flag the creatures whose association count is not 2 (only those that have
-- at least one link; a creature with none is not a legacy pair).
update public.creatures c
set legacy = true
where not c.legacy
  and exists (select 1 from public.creature_associations ca where ca.creature_id = c.id)
  and (select count(*) from public.creature_associations ca where ca.creature_id = c.id) <> 2;

-- Migration notes: list the legacy creatures.
do $$
declare
  r record;
begin
  for r in
    select c.id,
           (select count(*) from public.creature_associations ca where ca.creature_id = c.id) as n
    from public.creatures c
    where c.legacy
    order by c.id
  loop
    raise notice 'legacy: % (% associations)', r.id, r.n;
  end loop;
end
$$;

create or replace function public.enforce_creature_pair()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  is_legacy boolean;
  linked    int;
begin
  -- Re-inserting a link that exists (an upsert) changes nothing.
  if exists (
    select 1 from public.creature_associations
    where creature_id = new.creature_id and association_id = new.association_id
  ) then
    return new;
  end if;

  select c.legacy into is_legacy from public.creatures c where c.id = new.creature_id;
  if coalesce(is_legacy, false) then
    return new;
  end if;

  select count(*) into linked
  from public.creature_associations
  where creature_id = new.creature_id;

  if linked >= 2 then
    raise exception 'a creature combines exactly 2 associations'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists creature_associations_pair on public.creature_associations;
create trigger creature_associations_pair
  before insert on public.creature_associations
  for each row execute function public.enforce_creature_pair();

-- Check: select id from public.creatures where legacy order by id;
