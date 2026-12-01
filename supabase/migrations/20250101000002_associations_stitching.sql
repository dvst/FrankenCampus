-- Phase 3 (task 1): author membership, invites, association responses, notifications.
-- Task 2 appends the functions (link_author, respond_to_creature, recompute_creature_status) below.
-- Anonymous (guest) sessions use the "authenticated" role but never get an
-- association_authors row, so the membership checks below exclude them.

create table if not exists public.association_authors (
  user_id        uuid not null references auth.users (id) on delete cascade,
  association_id text not null references public.associations (id) on delete cascade,
  primary key (user_id, association_id)
);

-- Stores a hash of the invite code, never the code itself.
create table if not exists public.association_invites (
  association_id text primary key references public.associations (id) on delete cascade,
  code_hash      text not null
);

create table if not exists public.association_responses (
  creature_id    text not null references public.creatures (id) on delete cascade,
  association_id text not null references public.associations (id) on delete cascade,
  decision       text not null check (decision in ('accepted', 'declined')),
  created_at     timestamptz not null default now(),
  primary key (creature_id, association_id)
);

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  creature_id text not null references public.creatures (id) on delete cascade,
  message     text not null,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Indexes for foreign key lookups not covered by primary keys.
create index if not exists association_authors_association_id_idx on public.association_authors (association_id);
create index if not exists association_responses_association_id_idx on public.association_responses (association_id);
create index if not exists notifications_user_id_idx on public.notifications (user_id, read);
create index if not exists notifications_creature_id_idx on public.notifications (creature_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.association_authors   enable row level security;
alter table public.association_invites   enable row level security;
alter table public.association_responses enable row level security;
alter table public.notifications         enable row level security;

-- association_authors: a user reads only their own memberships.
-- No client insert/update/delete: memberships are created by link_author (SECURITY DEFINER).
drop policy if exists "authors read own memberships" on public.association_authors;
create policy "authors read own memberships" on public.association_authors
  for select to authenticated using (auth.uid() = user_id);

revoke insert, update, delete on public.association_authors from anon, authenticated;

-- association_invites: RLS on and no policies, so no client access at all.
-- Privileges are revoked as defense in depth.
revoke all on public.association_invites from anon, authenticated;

-- association_responses: select and insert only for members of the association.
-- No update or delete policy exists.
drop policy if exists "members read own association responses" on public.association_responses;
create policy "members read own association responses" on public.association_responses
  for select to authenticated using (
    exists (
      select 1 from public.association_authors aa
      where aa.user_id = auth.uid()
        and aa.association_id = association_responses.association_id
    )
  );

drop policy if exists "members insert own association responses" on public.association_responses;
create policy "members insert own association responses" on public.association_responses
  for insert to authenticated with check (
    exists (
      select 1 from public.association_authors aa
      where aa.user_id = auth.uid()
        and aa.association_id = association_responses.association_id
    )
  );

revoke all on public.association_responses from anon;
revoke update, delete on public.association_responses from authenticated;

-- notifications: a user reads and updates only their own rows.
-- Updates are limited to the read flag. Inserts come from the database functions only.
drop policy if exists "users read own notifications" on public.notifications;
create policy "users read own notifications" on public.notifications
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "users update own notifications" on public.notifications;
create policy "users update own notifications" on public.notifications
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.notifications from anon;
revoke insert, update, delete on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- Phase 3 (task 2): functions. All are SECURITY DEFINER with an empty search_path,
-- so every object is schema-qualified.
-- ---------------------------------------------------------------------------

-- recompute_creature_status: Requirement 4 rules.
--   alive never changes; any decline -> voted and acceptances cleared;
--   all associations accepted -> alive; at least one acceptance -> stitching.
-- Internal: called only by respond_to_creature, not exposed to clients.
create or replace function public.recompute_creature_status(creature_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
  total_count    int;
  accepted_count int;
  declined_count int;
  new_status     text;
  creature_title text;
  decliner_names text;
begin
  -- Lock the creature row so concurrent responses serialize.
  select c.status, c.title into current_status, creature_title
  from public.creatures c
  where c.id = recompute_creature_status.creature_id
  for update;

  if current_status is null or current_status not in ('voted', 'stitching') then
    return; -- unknown, proposed, or alive: never change
  end if;

  select count(*)::int into total_count
  from public.creature_associations ca
  where ca.creature_id = recompute_creature_status.creature_id;

  select
    count(*) filter (where r.decision = 'accepted')::int,
    count(*) filter (where r.decision = 'declined')::int
  into accepted_count, declined_count
  from public.association_responses r
  join public.creature_associations ca
    on ca.creature_id = r.creature_id and ca.association_id = r.association_id
  where r.creature_id = recompute_creature_status.creature_id;

  if declined_count > 0 then
    delete from public.association_responses r
    where r.creature_id = recompute_creature_status.creature_id
      and r.decision = 'accepted';
    new_status := 'voted';
  elsif total_count > 0 and accepted_count = total_count then
    new_status := 'alive';
  elsif accepted_count >= 1 then
    new_status := 'stitching';
  else
    new_status := 'voted';
  end if;

  if new_status <> current_status then
    update public.creatures c
       set status = new_status
     where c.id = recompute_creature_status.creature_id;

    -- Requirement 5.1: tell every user who voted for the creature.
    insert into public.notifications (user_id, creature_id, message)
    select v.user_id,
           recompute_creature_status.creature_id,
           'Creature "' || creature_title || '" is now ' || new_status || '.'
    from public.votes v
    where v.creature_id = recompute_creature_status.creature_id;
  end if;

  -- Requirements 3.2 and 5.2: a fresh decline (written in this transaction)
  -- notifies the authors of the creature's other associations, who are asked to
  -- respond again once the creature is back to voted. Associations that have
  -- declined are not asked again.
  if declined_count > 0 then
    select string_agg(a.display_name, ', ' order by a.display_name) into decliner_names
    from public.association_responses r
    join public.associations a on a.id = r.association_id
    where r.creature_id = recompute_creature_status.creature_id
      and r.decision = 'declined'
      and r.created_at = now();

    if decliner_names is not null then
      insert into public.notifications (user_id, creature_id, message)
      select distinct aa.user_id,
             recompute_creature_status.creature_id,
             decliner_names || ' declined "' || creature_title
               || '". Please respond again.'
      from public.creature_associations ca
      join public.association_authors aa on aa.association_id = ca.association_id
      where ca.creature_id = recompute_creature_status.creature_id
        and not exists (
          select 1 from public.association_responses r2
          where r2.creature_id = ca.creature_id
            and r2.association_id = ca.association_id
            and r2.decision = 'declined'
        );
    end if;
  elsif new_status = 'voted' and new_status <> current_status then
    -- Back to voted without a decline: ask every association to respond.
    insert into public.notifications (user_id, creature_id, message)
    select distinct aa.user_id,
           recompute_creature_status.creature_id,
           'Creature "' || creature_title || '" needs your association''s response.'
    from public.creature_associations ca
    join public.association_authors aa on aa.association_id = ca.association_id
    where ca.creature_id = recompute_creature_status.creature_id;
  end if;
end;
$$;

revoke all on function public.recompute_creature_status(text) from public, anon, authenticated;

-- link_author: checks the invite code against the stored sha256 hex hash and
-- creates the membership for the caller. Returns false for a wrong code, an
-- unknown association, or an anonymous (guest) session.
create or replace function public.link_author(code text, association_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  matched boolean;
begin
  if uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    return false;
  end if;

  if code is null or association_id is null then
    return false;
  end if;

  select exists (
    select 1
    from public.association_invites i
    where i.association_id = link_author.association_id
      and i.code_hash = encode(sha256(convert_to(link_author.code, 'UTF8')), 'hex')
  ) into matched;

  if not matched then
    return false;
  end if;

  insert into public.association_authors (user_id, association_id)
  values (uid, link_author.association_id)
  on conflict on constraint association_authors_pkey do nothing;

  return true;
end;
$$;

revoke all on function public.link_author(text, text) from public, anon;
grant execute on function public.link_author(text, text) to authenticated;

-- respond_to_creature: the caller must be a member of the association, the
-- association must be part of the creature, and the creature must be voted or
-- stitching. One response per association; it can change until the creature is alive.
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
  if uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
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
