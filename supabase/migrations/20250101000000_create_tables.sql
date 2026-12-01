-- Phase 2: core tables.
-- RLS policies, the vote totals view and the status trigger are added in a later migration (task 4).
-- No column stores the real name of any association; only fictional display names.

create table if not exists public.associations (
  id           text primary key,
  display_name text not null,
  theme        text not null,
  campus       text not null,
  color        text not null,
  matchable    boolean not null default true
);

create table if not exists public.degrees (
  id     text primary key,
  name   text not null,
  campus text not null
);

create table if not exists public.courses (
  id        text primary key,
  degree_id text not null references public.degrees (id) on delete cascade,
  name      text not null,
  topics    text[] not null default '{}'
);

create table if not exists public.creatures (
  id         text primary key,
  title      text not null,
  summary    text not null,
  format     text not null check (format in ('workshop', 'hackathon', 'mock-trial', 'talk')),
  topic      text not null,
  status     text not null default 'proposed'
             check (status in ('proposed', 'voted', 'stitching', 'alive')),
  created_at timestamptz not null default now()
);

create table if not exists public.creature_degrees (
  creature_id text not null references public.creatures (id) on delete cascade,
  degree_id   text not null references public.degrees (id) on delete cascade,
  primary key (creature_id, degree_id)
);

create table if not exists public.creature_associations (
  creature_id    text not null references public.creatures (id) on delete cascade,
  association_id text not null references public.associations (id) on delete cascade,
  primary key (creature_id, association_id)
);

create table if not exists public.votes (
  user_id     uuid not null references auth.users (id) on delete cascade,
  creature_id text not null references public.creatures (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, creature_id)
);

create table if not exists public.app_settings (
  key   text primary key,
  value text not null
);

insert into public.app_settings (key, value)
values ('vote_threshold', '5')
on conflict (key) do nothing;

-- Indexes for foreign key lookups not covered by primary keys.
create index if not exists courses_degree_id_idx on public.courses (degree_id);
create index if not exists creature_degrees_degree_id_idx on public.creature_degrees (degree_id);
create index if not exists creature_associations_association_id_idx on public.creature_associations (association_id);
create index if not exists votes_creature_id_idx on public.votes (creature_id);
