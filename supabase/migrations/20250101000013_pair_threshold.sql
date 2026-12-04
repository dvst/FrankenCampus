-- Phase 7 (task 2.1): vote threshold 2 and seed creatures as pairs.
--
-- 1. app_settings.vote_threshold becomes 2 (the app and the status trigger
--    read it from there; the app falls back to 5 only when it is missing).
-- 2. The five seed creatures that had 3 associations keep their first two
--    (the order in data/creatures.json) and lose the third link, then stop
--    being legacy. Responses already given by the dropped association stay in
--    their table and are ignored. Other creatures (for example ones created in
--    the lab, or older ones this file does not name) are not touched.
-- 3. Creatures still "proposed" that already have at least 2 votes become
--    "voted", as the vote trigger would have done under the new threshold.
-- Demo creatures (data/demo-creatures.json) are served without the database
-- and are already pairs.
-- Idempotent: safe to run again. Run in the Supabase SQL editor.

insert into public.app_settings (key, value)
values ('vote_threshold', '2')
on conflict (key) do update set value = excluded.value;

-- (creature id, association to drop): the third association of each seed creature.
with dropped (creature_id, association_id) as (
  values
    ('sourdough-sorting',       'red-calavera'),
    ('lidar-trail-mapping',     'ad-monstra'),
    ('robot-on-trial',          'graveyard-talks'),
    ('privacy-by-design-moot',  'ghoul'),
    ('green-books-talk',        'red-calavera')
)
delete from public.creature_associations ca
using dropped d
where ca.creature_id = d.creature_id
  and ca.association_id = d.association_id
  -- only when the creature really has 3 links, so a rerun never goes below 2
  and (select count(*) from public.creature_associations x where x.creature_id = ca.creature_id) = 3;

-- Seed creatures that now have exactly 2 links are no longer legacy.
update public.creatures c
set legacy = false
where c.legacy
  and (select count(*) from public.creature_associations ca where ca.creature_id = c.id) = 2;

-- Promote proposed creatures that already reach the new threshold.
update public.creatures c
set status = 'voted'
where c.status = 'proposed'
  and (select count(*) from public.votes v where v.creature_id = c.id) >= 2;

-- Check: select key, value from public.app_settings where key = 'vote_threshold';
-- Check: select id, legacy from public.creatures where legacy order by id;
