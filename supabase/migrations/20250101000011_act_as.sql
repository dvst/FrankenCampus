-- Phase 7 (task 1.1): "Act as" role switcher.
--
-- act_as(p_association) stores the role the visitor chose for their own
-- (anonymous) session, so the existing RLS policies and functions that check
-- public.association_authors keep working unchanged.
--   p_association = null        -> Student (no membership row)
--   p_association = '<id>'      -> Author of that one association
-- A visitor holds at most one membership at a time. Only the caller's own rows
-- are touched (auth.uid()); there is no way to act on another user.
-- Direct insert/update/delete on association_authors stays revoked for clients.
-- Idempotent: safe to run again.
create or replace function public.act_as(p_association text)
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

  if p_association is not null
     and not exists (select 1 from public.associations a where a.id = p_association) then
    raise exception 'not_found';
  end if;

  delete from public.association_authors aa where aa.user_id = uid;

  if p_association is not null then
    insert into public.association_authors (user_id, association_id)
    values (uid, p_association);
  end if;
end;
$$;

revoke all on function public.act_as(text) from public, anon;
grant execute on function public.act_as(text) to authenticated;
