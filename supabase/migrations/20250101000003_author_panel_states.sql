-- Phase 3 (task 7): response states for the /author panel.
-- association_responses RLS lets a member read only their own association's rows,
-- so the panel cannot see the other associations' states. This function returns
-- only the state (accepted, declined or pending) per association, and only for
-- creatures that involve one of the caller's own associations (Req 2.2, 2.3).
-- Nothing else (user ids, timestamps) is exposed. Anonymous sessions get no rows.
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
  where coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and exists (
      select 1
      from public.creature_associations mine
      join public.association_authors aa on aa.association_id = mine.association_id
      where aa.user_id = auth.uid()
        and mine.creature_id = ca.creature_id
    );
$$;
revoke all on function public.author_panel_states() from public, anon;
grant execute on function public.author_panel_states() to authenticated;
