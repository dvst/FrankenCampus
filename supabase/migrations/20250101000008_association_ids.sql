-- Phase 6 (task 3.1): move associations to the ids of data/associations.json.
--
-- Maps every earlier association id (both previous id sets) to the current id,
-- keyed by id only. For each current id that has an old row it upserts the
-- current row (name, category, color from data/associations.json; campus kept
-- from the old row), repoints every reference, then deletes the old rows.
-- Idempotent: on a database that already uses the current ids, or an empty
-- one, it changes nothing except making `campus` nullable.
-- After this migration, `npm run seed` keeps the rows in sync with the JSON.

-- `campus` is no longer part of the association data; keep old values, allow null.
alter table public.associations alter column campus drop not null;

create temporary table assoc_id_map (
  old_id text primary key,
  new_id text not null
);

insert into assoc_id_map (old_id, new_id) values
  -- first id set
  ('assoc-drone-dreamers',     'ad-monstra'),
  ('assoc-open-source-otters', 'ghoul'),
  ('assoc-circuit-sirens',     'ai-scream'),
  ('assoc-byte-bakers',        'i2crypt'),
  ('assoc-moot-masters',       'dead-bate'),
  ('assoc-campus-cooks',       'red-calavera'),
  ('assoc-pixel-pals',         'ghost-press'),
  ('assoc-green-ledger',       'fang-finance'),
  ('assoc-market-minds',       'witch-consulting'),
  ('assoc-trail-trekkers',     'spirits-abroad'),
  ('assoc-lab-coat-theatre',   'graveyard-talks'),
  ('assoc-pitch-pirates',      'frankenstart'),
  ('assoc-rights-roundtable',  'iuris-mortis'),
  ('assoc-night-owls-dev',     'innovamp-ai'),
  ('assoc-gearheads',          'isa'),
  -- second id set (prefixed)
  ('assoc-ad-monstra',         'ad-monstra'),
  ('assoc-ghoul',              'ghoul'),
  ('assoc-ai-scream',          'ai-scream'),
  ('assoc-i2crypt',            'i2crypt'),
  ('assoc-dead-bate',          'dead-bate'),
  ('assoc-red-calavera',       'red-calavera'),
  ('assoc-ghost-press',        'ghost-press'),
  ('assoc-fang-finance',       'fang-finance'),
  ('assoc-witch-consulting',   'witch-consulting'),
  ('assoc-spirits-abroad',     'spirits-abroad'),
  ('assoc-dead-talks',         'graveyard-talks'),
  ('assoc-frankenstart',       'frankenstart'),
  ('assoc-iuris-mortis',       'iuris-mortis'),
  ('assoc-innovamp-ai',        'innovamp-ai'),
  ('assoc-isa',                'isa');

-- Current rows, mirroring data/associations.json (theme = category).
create temporary table assoc_current (
  id           text primary key,
  display_name text not null,
  theme        text not null,
  color        text not null
);

insert into assoc_current (id, display_name, theme, color) values
  ('ad-monstra',       'Ad Monstra',                    'aerospace',        '#7C5CFF'),
  ('ghoul',            'GHOUL',                         'open-source',      '#39FF14'),
  ('ai-scream',        'AI Scream Collective',          'ai',               '#FF3EA5'),
  ('i2crypt',          'I2Crypt',                       'computing',        '#00E5FF'),
  ('dead-bate',        'Dead-Bate Club',                'debate',           '#FF8A00'),
  ('red-calavera',     'Red Calavera',                  'culture',          '#FFD60A'),
  ('ghost-press',      'The Ghost Press',               'journalism',       '#B8C0CC'),
  ('fang-finance',     'Fang Finance',                  'finance',          '#E63946'),
  ('witch-consulting', 'Witch Consulting',              'consulting',       '#9D4EDD'),
  ('spirits-abroad',   'Spirits Abroad Network',        'international',    '#4CC9F0'),
  ('graveyard-talks',  'Graveyard Talks',               'talks',            '#F72585'),
  ('frankenstart',     'FrankenSTART',                  'entrepreneurship', '#2EC4B6'),
  ('iuris-mortis',     'Iuris Mortis',                  'law',              '#C9A227'),
  ('innovamp-ai',      'InnoVAMP AI',                   'ai-business',      '#FF006E'),
  ('isa',              'ISA: Inter-Spirit Association', 'intercultural',    '#06D6A0');

-- 1. Upsert the current row for every current id that still has an old row.
insert into public.associations (id, display_name, theme, campus, color, matchable)
select c.id, c.display_name, c.theme, o.campus, c.color, o.matchable
from assoc_current c
join lateral (
  select a.campus, a.matchable
  from assoc_id_map m
  join public.associations a on a.id = m.old_id
  where m.new_id = c.id
  order by a.id
  limit 1
) o on true
on conflict (id) do update
  set display_name = excluded.display_name,
      theme        = excluded.theme,
      color        = excluded.color,
      campus       = coalesce(public.associations.campus, excluded.campus);

-- 2. Repoint references. A reference whose new key already exists is a
--    duplicate and is removed in step 3.
update public.association_authors t set association_id = m.new_id
from assoc_id_map m
where t.association_id = m.old_id
  and not exists (
    select 1 from public.association_authors x
    where x.user_id = t.user_id and x.association_id = m.new_id
  );

update public.association_invites t set association_id = m.new_id
from assoc_id_map m
where t.association_id = m.old_id
  and not exists (
    select 1 from public.association_invites x where x.association_id = m.new_id
  );

update public.association_responses t set association_id = m.new_id
from assoc_id_map m
where t.association_id = m.old_id
  and not exists (
    select 1 from public.association_responses x
    where x.creature_id = t.creature_id and x.association_id = m.new_id
  );

update public.creature_associations t set association_id = m.new_id
from assoc_id_map m
where t.association_id = m.old_id
  and not exists (
    select 1 from public.creature_associations x
    where x.creature_id = t.creature_id and x.association_id = m.new_id
  );

update public.association_private t set association_id = m.new_id
from assoc_id_map m
where t.association_id = m.old_id
  and not exists (
    select 1 from public.association_private x where x.association_id = m.new_id
  );

-- 3. Delete the old rows; remaining duplicate references cascade with them.
delete from public.associations where id in (select old_id from assoc_id_map);

drop table assoc_id_map;
drop table assoc_current;

-- Check: select id, display_name from public.associations order by id;
