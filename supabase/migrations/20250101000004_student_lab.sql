-- Phase 4 (task 1): student lab. Attempt log, creature reports, hidden flag,
-- hide trigger and the daily limit check. Idempotent: safe to run more than once.
-- Both new tables have RLS enabled and NO client policies, so only the server
-- (service role, which bypasses RLS) can read or write them.

-- ---------------------------------------------------------------------------
-- lab_attempts: one row per lab attempt. attempt_day is the Europe/Madrid
-- calendar day, so the daily limits reset at Madrid midnight.
-- ---------------------------------------------------------------------------
create table if not exists public.lab_attempts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  attempt_day date not null default ((now() at time zone 'Europe/Madrid')::date),
  status      text not null check (status in ('ok', 'rejected', 'failed')),
  created_at  timestamptz not null default now()
);

create index if not exists lab_attempts_day_user_idx
  on public.lab_attempts (attempt_day, user_id);

alter table public.lab_attempts enable row level security;
revoke all on public.lab_attempts from anon, authenticated;

-- ---------------------------------------------------------------------------
-- creature_reports: at most one report per user per creature.
-- ---------------------------------------------------------------------------
create table if not exists public.creature_reports (
  creature_id text not null references public.creatures (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  primary key (creature_id, user_id)
);

alter table public.creature_reports enable row level security;
revoke all on public.creature_reports from anon, authenticated;

-- ---------------------------------------------------------------------------
-- creatures.hidden: set by the trigger below when a creature gets 3 reports.
-- ---------------------------------------------------------------------------
alter table public.creatures
  add column if not exists hidden boolean not null default false;

-- ---------------------------------------------------------------------------
-- Hide trigger: runs synchronously in the same transaction as the report
-- insert, so the 3rd report hides the creature immediately.
-- SECURITY DEFINER with an empty search_path, like apply_vote_status().
-- ---------------------------------------------------------------------------
create or replace function public.apply_report_hide()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  total int;
begin
  select count(*)::int into total
  from public.creature_reports r
  where r.creature_id = new.creature_id;

  if total >= 3 then
    update public.creatures
       set hidden = true
     where id = new.creature_id and hidden = false;
  end if;

  return null;
end;
$$;

revoke all on function public.apply_report_hide() from public, anon, authenticated;

drop trigger if exists creature_reports_apply_hide on public.creature_reports;
create trigger creature_reports_apply_hide
  after insert on public.creature_reports
  for each row execute function public.apply_report_hide();

-- ---------------------------------------------------------------------------
-- check_lab_limits: true when the user may make another attempt today.
-- Returns false when the user already has 3 or more attempts today (Madrid
-- day), or when all users together reached the global cap. The cap lives in
-- the DAILY_GLOBAL_CAP environment variable, so the server passes it in.
-- Every attempt row counts, whatever its status.
-- Only the service role can execute it.
-- ---------------------------------------------------------------------------
create or replace function public.check_lab_limits(p_user uuid, p_global_cap int)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today      date := (now() at time zone 'Europe/Madrid')::date;
  user_count int;
  all_count  int;
begin
  select count(*)::int into user_count
  from public.lab_attempts a
  where a.user_id = p_user and a.attempt_day = today;

  if user_count >= 3 then
    return false;
  end if;

  select count(*)::int into all_count
  from public.lab_attempts a
  where a.attempt_day = today;

  if all_count >= p_global_cap then
    return false;
  end if;

  return true;
end;
$$;

revoke all on function public.check_lab_limits(uuid, int) from public, anon, authenticated;
grant execute on function public.check_lab_limits(uuid, int) to service_role;
