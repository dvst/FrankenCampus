-- Phase 8 (task 2.3): comments record the persona that wrote them.
--
-- Adds persona_kind, persona_degree and persona_association to public.comments.
-- They are filled ONLY by a BEFORE INSERT trigger from the writer's rows at
-- that moment, never from the client:
--   * next step (post_next_step)       -> author of the comment's association
--   * plain comment, author membership -> author of the demo_personas
--     association when the writer is still an author of it (association_authors),
--     else of their first membership (Phase 7 sessions have no persona row)
--   * plain comment, student persona   -> student of the demo_personas degree
--   * anything else                    -> null (shown with the plain alias)
-- Whatever the insert carried in these columns is overwritten. Clients cannot
-- send them anyway: their insert grant stays limited to (creature_id, body,
-- tag), and the insert policy, rate limit, post_next_step and hide_comment
-- from migration 15 are unchanged. Existing comments keep null (shown as before).
--
-- Requires migrations 15 (comments) and 16 (demo_personas).
-- Idempotent: safe to run again. Run in the Supabase SQL editor.

alter table public.comments
  add column if not exists persona_kind text,
  add column if not exists persona_degree text
    references public.degrees (id) on delete set null,
  add column if not exists persona_association text
    references public.associations (id) on delete set null;

-- Lenient on purpose: a deleted degree or association sets its column to null,
-- and the view then falls back to the plain alias.
alter table public.comments drop constraint if exists comments_persona_fields;
alter table public.comments add constraint comments_persona_fields check (
  (persona_kind is null and persona_degree is null and persona_association is null)
  or (persona_kind = 'student' and persona_association is null)
  or (persona_kind = 'author' and persona_degree is null)
);

create or replace function public.comments_set_persona()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p_kind text;
  p_degree text;
  p_association text;
begin
  new.persona_kind := null;
  new.persona_degree := null;
  new.persona_association := null;

  if new.kind = 'next_step' then
    -- post_next_step already checked the writer is an author of this association.
    if new.association_id is not null then
      new.persona_kind := 'author';
      new.persona_association := new.association_id;
    end if;
    return new;
  end if;

  select dp.kind, dp.degree_id, dp.association_id
    into p_kind, p_degree, p_association
  from public.demo_personas dp
  where dp.user_id = new.user_id;

  -- association_authors decides the author role, as in RLS and the UI.
  if exists (select 1 from public.association_authors aa where aa.user_id = new.user_id) then
    new.persona_kind := 'author';
    if p_kind = 'author' and exists (
      select 1 from public.association_authors aa
      where aa.user_id = new.user_id and aa.association_id = p_association
    ) then
      new.persona_association := p_association;
    else
      select aa.association_id into new.persona_association
      from public.association_authors aa
      where aa.user_id = new.user_id
      order by aa.association_id
      limit 1;
    end if;
  elsif p_kind = 'student' and p_degree is not null then
    new.persona_kind := 'student';
    new.persona_degree := p_degree;
  end if;

  return new;
end;
$$;

-- Only the trigger calls it.
revoke all on function public.comments_set_persona() from public, anon, authenticated;

drop trigger if exists comments_set_persona on public.comments;
create trigger comments_set_persona
  before insert on public.comments
  for each row execute function public.comments_set_persona();

-- Defense in depth: restate the Phase 7 client grants (select all columns,
-- insert only creature_id, body and tag, no update or delete).
revoke all on public.comments from public, anon, authenticated;
grant select on public.comments to anon, authenticated;
grant insert (creature_id, body, tag) on public.comments to authenticated;

-- Check:
--   select column_name from information_schema.columns
--    where table_schema = 'public' and table_name = 'comments' and column_name like 'persona_%';
--   select tgname from pg_trigger where tgrelid = 'public.comments'::regclass and not tgisinternal;
--   select id, kind, persona_kind, persona_degree, persona_association
--     from public.comments order by created_at desc limit 5;
