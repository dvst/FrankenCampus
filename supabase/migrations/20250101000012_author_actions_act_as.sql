-- Phase 7 (task 1.3): author actions work for "Act as" sessions.
--
-- respond_to_creature and author_panel_states used to refuse every anonymous
-- session. Visitors now hold their role as an association_authors row written
-- only by act_as(), so that row is the check: no row, no access (students stay
-- locked out). Everything else is unchanged: the association must be part of
-- the creature and the stage must be voted or stitching.
-- link_author (invite codes) keeps refusing anonymous sessions.
-- Idempotent: safe to run again.
create or replace function public.respond_to_creature(creature_id text, association_id text, decision text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  current_status text;
begin
  if uid is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if decision is null or decision not in ('accepted', 'declined') then
    raise exception 'invalid decision' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.association_authors aa
    where aa.user_id = uid
      and aa.association_id = respond_to_creature.association_id
  ) then
    raise exception 'not a member of this association' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.creature_associations ca
    where ca.creature_id = respond_to_creature.creature_id
      and ca.association_id = respond_to_creature.association_id
  ) then
    raise exception 'association is not part of this creature' using errcode = '22023';
  end if;

  select c.status into current_status
  from public.creatures c
  where c.id = respond_to_creature.creature_id
  for update;

  if current_status is null or current_status not in ('voted', 'stitching') then
    raise exception 'creature cannot receive responses in status %', coalesce(current_status, 'unknown')
      using errcode = '22023';
  end if;

  insert into public.association_responses (creature_id, association_id, decision)
  values (respond_to_creature.creature_id, respond_to_creature.association_id, respond_to_creature.decision)
  on conflict on constraint association_responses_pkey
  do update set decision = excluded.decision, created_at = now();

  perform public.recompute_creature_status(respond_to_creature.creature_id);
end;
$$;

revoke all on function public.respond_to_creature(text, text, text) from public, anon;
grant execute on function public.respond_to_creature(text, text, text) to authenticated;

create or replace function public.author_panel_states()
returns table (creature_id text, association_id text, state text)
language sql
stable
security definer
set search_path = ''
as $$
  select ca.creature_id,
         ca.association_id,
         coalesce(r.decision, 'pending') as state
  from public.creature_associations ca
  left join public.association_responses r
    on r.creature_id = ca.creature_id and r.association_id = ca.association_id
  where exists (
      select 1
      from public.creature_associations mine
      join public.association_authors aa on aa.association_id = mine.association_id
      where aa.user_id = auth.uid()
        and mine.creature_id = ca.creature_id
    );
$$;
revoke all on function public.author_panel_states() from public, anon;
grant execute on function public.author_panel_states() to authenticated;
