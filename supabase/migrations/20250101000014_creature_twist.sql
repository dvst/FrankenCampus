-- Phase 7 (task 2.3): the lab twist and what was kept from the student's idea.
--
-- creatures.twist         the unexpected angle only this pair could deliver (<= 200 chars)
-- creatures.from_your_idea what was kept from the student's idea (<= 160 chars)
-- creatures.contributions  jsonb array of {"associationId", "role"}; already added
--                          by migration 10, repeated here with `if not exists` so
--                          this file is safe on its own.
--
-- All three are nullable: legacy, seed and demo creatures keep their rows
-- untouched and the pages render them without these fields.
-- RLS is untouched: the new columns follow the existing creatures policies
-- (public read; only the service role inserts, which is what the lab route
-- uses). There is no insert function or RPC for creatures, so nothing else
-- needs updating.
-- Idempotent: safe to run again. Run in the Supabase SQL editor.
alter table public.creatures
  add column if not exists twist text,
  add column if not exists from_your_idea text,
  add column if not exists contributions jsonb;
alter table public.creatures
  drop constraint if exists creatures_twist_length;
alter table public.creatures
  add constraint creatures_twist_length
  check (twist is null or char_length(twist) <= 200);
alter table public.creatures
  drop constraint if exists creatures_from_your_idea_length;
alter table public.creatures
  add constraint creatures_from_your_idea_length
  check (from_your_idea is null or char_length(from_your_idea) <= 160);
alter table public.creatures
  drop constraint if exists creatures_contributions_is_array;
alter table public.creatures
  add constraint creatures_contributions_is_array
  check (contributions is null or jsonb_typeof(contributions) = 'array');
-- Check: select column_name from information_schema.columns
--        where table_name = 'creatures' and column_name in ('twist','from_your_idea','contributions');
