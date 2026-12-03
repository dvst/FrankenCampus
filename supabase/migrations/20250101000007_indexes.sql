-- Phase 6 (task 2.5, requirement 1.6): indexes for the columns the app filters,
-- joins and sorts on that earlier migrations do not cover yet.
-- Idempotent ("if not exists"). Indexes only: no data, RLS or policy changes.
--
-- Already covered, so NOT repeated here (a primary key or earlier index has the
-- column as its leading column):
--   votes(creature_id)                  votes_creature_id_idx (migration 0)
--   votes(user_id)                      primary key (user_id, creature_id)
--   creature_associations(creature_id)  primary key (creature_id, association_id)
--   creature_associations(association_id) creature_associations_association_id_idx
--   creature_degrees(creature_id)       primary key (creature_id, degree_id)
--   creature_degrees(degree_id)         creature_degrees_degree_id_idx
--   association_authors(user_id)        primary key (user_id, association_id)
--   association_authors(association_id) association_authors_association_id_idx
--   association_responses(creature_id)  primary key (creature_id, association_id)
--   creature_reports(creature_id)       primary key (creature_id, user_id)
--   lab_attempts(attempt_day[, user_id]) lab_attempts_day_user_idx
--   lab_rejections(user_id, created_at) lab_rejections_user_time_idx
--   notifications(user_id, read)        notifications_user_id_idx
-- There is no creatures.degree_id column (degrees are linked through
-- creature_degrees) and no query filters creatures by status, so the
-- creatures(degree_id, status) index from the design does not apply.

-- Degree feed (lib/queries.ts getCreaturesForDegree): hidden = false, ordered
-- by created_at. Partial index on the visible rows only; the predicate matches
-- the query's filter exactly so the planner can use it.
create index if not exists creatures_visible_created_at_idx
  on public.creatures (created_at)
  where hidden = false;

-- Notification bell (app/components/NotificationBell.tsx): RLS limits rows to
-- user_id = auth.uid(), then orders by created_at desc and takes 20. The
-- existing (user_id, read) index cannot serve the sort.
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

-- Foreign keys to auth.users (on delete cascade) whose column is not the
-- leading column of any index. Deleting a user (for example cleaning up old
-- anonymous sessions) would otherwise scan these tables. The Supabase
-- Performance advisor reports them as "unindexed foreign keys".
create index if not exists lab_attempts_user_id_idx
  on public.lab_attempts (user_id);

create index if not exists creature_reports_user_id_idx
  on public.creature_reports (user_id);

-- To confirm after applying (SQL editor, read-only). On small tables the
-- planner may still prefer a sequential scan; that is expected until the
-- tables grow.
--   explain select id from public.creatures
--     where hidden = false order by created_at;
--   explain select id from public.notifications
--     where user_id = '00000000-0000-0000-0000-000000000000'
--     order by created_at desc limit 20;
--   explain delete from public.lab_attempts
--     where user_id = '00000000-0000-0000-0000-000000000000';
--   explain delete from public.creature_reports
--     where user_id = '00000000-0000-0000-0000-000000000000';
