-- Phase 8 (task 2.1): demo personas for "Act as".
--
-- public.demo_personas stores the persona the visitor chose for their own
-- (anonymous) session: a student of one degree, or an author of one
-- association. Clients can only read their own row; every write goes through
-- act_as(), which also keeps public.association_authors in sync so the
-- existing RLS policies and functions (respond_to_creature, post_next_step,
-- hide_comment, author_panel_states) keep working unchanged.
--
-- act_as(p_association, p_degree):
--   (null,  null)       -> plain Student, no persona row, no membership (Phase 7 behaviour, also the reset)
--   (null,  '<degree>') -> Student of that degree, no membership row
--   ('<id>', null)      -> Author of that one association (single membership row)
--   ('<id>', '<degree>') -> rejected (invalid_input)
-- Only the caller's own rows are touched (auth.uid()).
-- Idempotent: safe to run again. Run in the Supabase SQL editor.

create table if not exists public.demo_personas (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  kind           text not null check (kind in ('student', 'author')),
  degree_id      text references public.degrees (id),
  association_id text references public.associations (id),
  updated_at     timestamptz not null default now(),
  constraint demo_personas_kind_fields check (
       (kind = 'student' and degree_id is not null and association_id is null)
    or (kind = 'author' and association_id is not null)
  )
);

alter table public.demo_personas enable row level security;

drop policy if exists "read own persona" on public.demo_personas;
create policy "read own persona" on public.demo_personas
  for select to authenticated using (user_id = auth.uid());

-- Defense in depth: clients can only read (their own row, through RLS).
revoke all on public.demo_personas from public, anon, authenticated;
grant select on public.demo_personas to authenticated;

-- The parameter list changes, so drop the Phase 7 signature first; keeping
-- both would make the rpc call ambiguous.
drop function if exists public.act_as(text);

create or replace function public.act_as(p_association text, p_degree text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'no_session';
  end if;

  if p_association is not null and p_degree is not null then
    raise exception 'invalid_input';
  end if;

  if p_association is not null
     and not exists (select 1 from public.associations a where a.id = p_association) then
    raise exception 'not_found';
  end if;

  if p_degree is not null
     and not exists (select 1 from public.degrees d where d.id = p_degree) then
    raise exception 'not_found';
  end if;

  delete from public.association_authors aa where aa.user_id = uid;

  if p_association is not null then
    insert into public.association_authors (user_id, association_id)
    values (uid, p_association);

    insert into public.demo_personas (user_id, kind, degree_id, association_id, updated_at)
    values (uid, 'author', null, p_association, now())
    on conflict (user_id) do update
      set kind = excluded.kind,
          degree_id = excluded.degree_id,
          association_id = excluded.association_id,
          updated_at = excluded.updated_at;
  elsif p_degree is not null then
    insert into public.demo_personas (user_id, kind, degree_id, association_id, updated_at)
    values (uid, 'student', p_degree, null, now())
    on conflict (user_id) do update
      set kind = excluded.kind,
          degree_id = excluded.degree_id,
          association_id = excluded.association_id,
          updated_at = excluded.updated_at;
  else
    delete from public.demo_personas dp where dp.user_id = uid;
  end if;
end;
$$;

revoke all on function public.act_as(text, text) from public, anon;
grant execute on function public.act_as(text, text) to authenticated;

-- Check:
--   select proname, pg_get_function_identity_arguments(oid) from pg_proc where proname = 'act_as';
--   select policyname, cmd from pg_policies where tablename = 'demo_personas';
