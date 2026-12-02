-- Phase 5 (task 5): log of rejected lab inputs, used for the temporary block.
-- RLS enabled with no client policies: only the service role can use it.
create table if not exists public.lab_rejections (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists lab_rejections_user_time_idx
  on public.lab_rejections (user_id, created_at desc);

alter table public.lab_rejections enable row level security;
revoke all on public.lab_rejections from anon, authenticated;
