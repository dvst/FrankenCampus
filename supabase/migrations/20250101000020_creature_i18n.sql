-- Phase 8 (task 6.3, requirement 5.1, 5.3): creatures in English and Spanish.
--
-- How the columns are used:
--   - the base columns (title, summary, description, topic, twist,
--     from_your_idea, contributions) keep the language the creature was
--     written in, named by `source_locale`;
--   - `i18n` holds the translation into the other language under its locale
--     key: {"es": {...}} for an English creature, {"en": {...}} for a Spanish
--     one. Each entry has title, summary, topic and, when the creature has
--     them, twist, fromYourIdea and contributions [{associationId, role}]
--     with the same association ids as the base contributions.
--   - `i18n_attempts` / `i18n_attempted_at` bound the translation calls: the
--     server translates right after a lab creature is published and, if that
--     fails, retries on a later view in the other language, at most 3 times
--     per creature and at least 10 minutes apart (lib/creature-translation.ts).
--
-- RLS is untouched: the creatures policies stay as they are (public read of
-- visible rows, no client insert/update/delete policy). Only the server
-- writes these columns, with the service role.
-- Idempotent: safe to run again. Run in the Supabase SQL editor.

alter table public.creatures
  add column if not exists source_locale text not null default 'en',
  add column if not exists i18n jsonb not null default '{}'::jsonb,
  add column if not exists i18n_attempts smallint not null default 0,
  add column if not exists i18n_attempted_at timestamptz;

alter table public.creatures drop constraint if exists creatures_source_locale_check;
alter table public.creatures
  add constraint creatures_source_locale_check check (source_locale in ('en', 'es'));

alter table public.creatures drop constraint if exists creatures_i18n_is_object;
alter table public.creatures
  add constraint creatures_i18n_is_object check (jsonb_typeof(i18n) = 'object');

alter table public.creatures drop constraint if exists creatures_i18n_attempts_range;
alter table public.creatures
  add constraint creatures_i18n_attempts_range check (i18n_attempts between 0 and 100);

-- Existing lab creatures were written in Spanish: the Phase 5-7 lab prompt
-- always asked for Spanish. Seed creatures (data/creatures.json) are English.
-- Only rows that never went through the translation step (no translation,
-- no attempt) are touched, so creatures published after this migration keep
-- their source_locale when the file runs again.
update public.creatures
set source_locale = 'es'
where source_locale = 'en'
  and i18n = '{}'::jsonb
  and i18n_attempts = 0
  and id not in (
    'sourdough-sorting', 'otter-sql-clinic', 'lidar-trail-mapping', 'singing-pid',
    'robot-on-trial', 'privacy-by-design-moot', 'green-books-talk', 'pirate-pitch-jam'
  );

-- Phase 8 picks (task 3.3) were written in the language of their suggestion
-- set. Sets in English give English creatures: matched by the title of the
-- picked suggestion, as the set does not store the creature id.
do $$
begin
  if to_regclass('public.lab_suggestions') is not null then
    update public.creatures c
    set source_locale = 'en'
    from public.lab_suggestions s
    where c.source_locale = 'es'
      and c.i18n = '{}'::jsonb
      and c.i18n_attempts = 0
      and s.locale = 'en'
      and s.used_at is not null
      and s.picked_index is not null
      and c.title = s.payload -> 'suggestions' -> s.picked_index::int ->> 'title';
  end if;
end $$;

-- Check:
--   select column_name, data_type, column_default from information_schema.columns
--     where table_schema = 'public' and table_name = 'creatures'
--       and column_name in ('source_locale', 'i18n', 'i18n_attempts', 'i18n_attempted_at');
--   select source_locale, count(*) from public.creatures group by 1;
--   -- after `npm run seed`: every seed creature has Spanish
--   select id, i18n -> 'es' ->> 'title' as title_es from public.creatures
--     where id in ('sourdough-sorting', 'robot-on-trial');
