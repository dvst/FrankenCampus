-- Phase 8 (task 4, requirement 8.3): everyone sees the current answers of a
-- creature's two associations on its page.
--
-- association_responses RLS lets a member read only their own association's
-- rows, and author_panel_states() only answers authors. creature_answers()
-- returns, for one visible (not hidden) creature, only the state of each linked
-- association: accepted, declined or pending. No user ids, no timestamps, no
-- authors. Writes are unchanged: respond_to_creature() is still the only path
-- and keeps its author, pair and stage checks.
-- Idempotent: safe to run again. Run in the Supabase SQL editor.
create or replace function public.creature_answers(p_creature text)
returns table (association_id text, state text)
language sql
stable
security definer
set search_path = ''
as $$
  select ca.association_id,
         coalesce(r.decision, 'pending') as state
  from public.creature_associations ca
  join public.creatures c on c.id = ca.creature_id and c.hidden = false
  left join public.association_responses r
    on r.creature_id = ca.creature_id and r.association_id = ca.association_id
  where ca.creature_id = p_creature
  order by ca.association_id;
$$;

revoke all on function public.creature_answers(text) from public;
grant execute on function public.creature_answers(text) to anon, authenticated;

-- Check: select * from public.creature_answers('robot-on-trial');
