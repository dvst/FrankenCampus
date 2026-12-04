-- Phase 7 (task 1.2): the creature stores the topic, a description and what
-- each of its 2 associations contributes.
--
-- `topic` already exists (not null) since the first migration; it now holds the
-- topic the model proposes. `description` and `contributions` are nullable so
-- existing creatures keep their rows untouched; the lab always fills them.
-- `contributions` is an array of {"associationId": text, "role": text}.
-- RLS is untouched: the new columns follow the existing creatures policies,
-- and only the service role can insert.
-- Idempotent: safe to run again.
alter table public.creatures
  add column if not exists description text,
  add column if not exists contributions jsonb;
alter table public.creatures
  drop constraint if exists creatures_contributions_is_array;
alter table public.creatures
  add constraint creatures_contributions_is_array
  check (contributions is null or jsonb_typeof(contributions) = 'array');
