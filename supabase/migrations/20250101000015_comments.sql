-- Phase 7 (task 4.1): comments, next steps and hiding.
--
-- public.comments
--   * anyone (anon or authenticated) reads visible comments (hidden = false)
--   * an authenticated visitor (anonymous Supabase sessions use this role) can
--     insert only their own plain comment: user_id = auth.uid(), kind = 'comment',
--     no association, not hidden, at most 5 per 10 minutes
--   * no client update or delete (privileges revoked, no policies)
--   * next steps and hiding go through SECURITY DEFINER functions that check
--     public.association_authors for auth.uid() ("Act as" writes that row) and
--     that the association belongs to the creature's pair.
--
-- creatures.id is text (see migration 0), so creature_id is text.
-- The pair is the creature's two associations. Legacy creatures with more
-- than two links use the first two ordered by association_id.
-- Idempotent: safe to run again. Run in the Supabase SQL editor.

create table if not exists public.comments (
  id             uuid primary key default gen_random_uuid(),
  creature_id    text not null references public.creatures (id) on delete cascade,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body           text not null check (char_length(body) between 3 and 500),
  tag            text check (tag in ('like', 'dislike', 'idea')),
  kind           text not null default 'comment' check (kind in ('comment', 'next_step')),
  association_id text references public.associations (id) on delete set null,
  hidden         boolean not null default false,
  created_at     timestamptz not null default now()
);

create index if not exists comments_creature on public.comments (creature_id, kind, created_at desc);
create index if not exists comments_user_time on public.comments (user_id, created_at);

alter table public.comments enable row level security;

-- Counts the caller's recent comments regardless of RLS (hidden ones too), so
-- hiding a comment cannot be used to dodge the rate limit. Returns only a
-- number for the caller's own rows.
create or replace function public.recent_comment_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.comments c
  where c.user_id = auth.uid()
    and c.created_at > now() - interval '10 minutes';
$$;

revoke all on function public.recent_comment_count() from public, anon;
grant execute on function public.recent_comment_count() to authenticated;

drop policy if exists "read visible comments" on public.comments;
create policy "read visible comments" on public.comments
  for select to anon, authenticated using (not hidden);

drop policy if exists "post own plain comment" on public.comments;
create policy "post own plain comment" on public.comments
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and kind = 'comment'
    and association_id is null
    and hidden = false
    and public.recent_comment_count() < 5
  );

-- Defense in depth: clients can only select and insert.
revoke all on public.comments from public, anon, authenticated;
grant select on public.comments to anon, authenticated;
grant insert (creature_id, body, tag) on public.comments to authenticated;

-- ---------------------------------------------------------------------------
-- post_next_step: author of one of the pair's associations posts a highlighted
-- comment for that association.
-- ---------------------------------------------------------------------------
create or replace function public.post_next_step(p_creature text, p_association text, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_id uuid;
begin
  if uid is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if p_body is null or char_length(p_body) not between 3 and 500 then
    raise exception 'invalid body' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.association_authors aa
    where aa.user_id = uid and aa.association_id = p_association
  ) then
    raise exception 'not a member of this association' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from (
      select ca.association_id
      from public.creature_associations ca
      where ca.creature_id = p_creature
      order by ca.association_id
      limit 2
    ) pair
    where pair.association_id = p_association
  ) then
    raise exception 'association is not part of this creature' using errcode = '22023';
  end if;

  insert into public.comments (creature_id, user_id, body, kind, association_id)
  values (p_creature, uid, p_body, 'next_step', p_association)
  returning id into new_id;

  return new_id;
end;
$$;

revoke all on function public.post_next_step(text, text, text) from public, anon;
grant execute on function public.post_next_step(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- hide_comment: an author of one of the creature's pair associations hides any
-- comment on that creature. Hidden comments disappear for everyone (select
-- policy). Hiding is one way: there is no unhide function.
-- ---------------------------------------------------------------------------
create or replace function public.hide_comment(p_comment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  target_creature text;
begin
  if uid is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  select c.creature_id into target_creature
  from public.comments c
  where c.id = p_comment;

  if target_creature is null then
    raise exception 'not_found' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from (
      select ca.association_id
      from public.creature_associations ca
      where ca.creature_id = target_creature
      order by ca.association_id
      limit 2
    ) pair
    join public.association_authors aa
      on aa.association_id = pair.association_id and aa.user_id = uid
  ) then
    raise exception 'not an author of this creature''s pair' using errcode = '42501';
  end if;

  update public.comments c set hidden = true where c.id = p_comment;
end;
$$;

revoke all on function public.hide_comment(uuid) from public, anon;
grant execute on function public.hide_comment(uuid) to authenticated;

-- Check: select policyname, cmd from pg_policies where tablename = 'comments';
