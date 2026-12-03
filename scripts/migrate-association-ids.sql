-- One-off live-DB migration: old association ids -> new fictional ids.
-- NOT a migration file: run it by hand in the Supabase SQL editor, once, after
-- the code is deployed and the migrations are applied. Order: this script, then
-- `npm run seed` (which upserts the 15 new rows idempotently and fills
-- association_private). It is safe to run before or after the seed.
-- Contains only fictional names. Everything runs in one transaction.
begin;

create temporary table assoc_id_map (old_id text primary key, new_id text not null unique, display_name text not null, theme text not null) on commit drop;
insert into assoc_id_map values
  ('assoc-drone-dreamers',      'assoc-ad-monstra',      'Ad Monstra',                    'Aeroespacial'),
  ('assoc-open-source-otters',  'assoc-ghoul',           'GHOUL',                         'Software libre'),
  ('assoc-circuit-sirens',      'assoc-ai-scream',       'AI Scream Collective',          'IA'),
  ('assoc-byte-bakers',         'assoc-i2crypt',         'I2Crypt',                       'Informática'),
  ('assoc-moot-masters',        'assoc-dead-bate',       'Dead-Bate Club',                'Debate'),
  ('assoc-campus-cooks',        'assoc-red-calavera',    'Red Calavera',                  'Cultura latina'),
  ('assoc-pixel-pals',          'assoc-ghost-press',     'The Ghost Press',               'Periodismo'),
  ('assoc-green-ledger',        'assoc-fang-finance',    'Fang Finance',                  'Finanzas'),
  ('assoc-market-minds',        'assoc-witch-consulting','Witch Consulting',              'Consultoría'),
  ('assoc-trail-trekkers',      'assoc-spirits-abroad',  'Spirits Abroad Network',        'Internacional'),
  ('assoc-lab-coat-theatre',    'assoc-dead-talks',      'DEAD Talks',                    'Ideas y charlas'),
  ('assoc-pitch-pirates',       'assoc-frankenstart',    'FrankenSTART',                  'Emprendimiento'),
  ('assoc-rights-roundtable',   'assoc-iuris-mortis',    'Iuris Mortis',                  'Derecho'),
  ('assoc-night-owls-dev',      'assoc-innovamp-ai',     'InnoVAMP AI',                   'IA y negocio'),
  ('assoc-gearheads',           'assoc-isa',             'ISA: Inter-Spirit Association', 'Interculturalidad');

-- 1. Insert the new rows, copying campus and color from the old ones.
insert into public.associations (id, display_name, theme, campus, color)
select m.new_id, m.display_name, m.theme, a.campus, a.color
from assoc_id_map m join public.associations a on a.id = m.old_id
on conflict (id) do update
  set display_name = excluded.display_name, theme = excluded.theme,
      campus = excluded.campus, color = excluded.color;

-- 2. Repoint every table that references association ids.
update public.association_authors   t set association_id = m.new_id from assoc_id_map m where t.association_id = m.old_id;
update public.association_invites   t set association_id = m.new_id from assoc_id_map m where t.association_id = m.old_id;
update public.association_responses t set association_id = m.new_id from assoc_id_map m where t.association_id = m.old_id;
update public.creature_associations t set association_id = m.new_id from assoc_id_map m where t.association_id = m.old_id;

-- 3. Delete the old rows (nothing references them now).
delete from public.associations where id in (select old_id from assoc_id_map);

commit;
-- Check afterwards: select id, display_name from public.associations order by id;  -- 15 new ids, no old ones
