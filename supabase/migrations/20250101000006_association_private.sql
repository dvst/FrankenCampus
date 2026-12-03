-- Rebrand: real association names live only here, readable by the service role.
-- RLS is on with no policies, and privileges are revoked, so anon and
-- authenticated clients get no access. Values are loaded by `npm run seed`
-- from the gitignored data/association-real-names.local.json.
create table if not exists public.association_private (
  association_id text primary key references public.associations (id) on delete cascade,
  real_name      text not null
);
alter table public.association_private enable row level security;
revoke all on public.association_private from anon, authenticated;
