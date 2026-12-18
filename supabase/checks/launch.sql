-- Read-only launch checks. Run in the FRANKFURT project's SQL Editor.
-- This is not a migration. No data or settings are changed; no secrets are shown.

-- Both extensions should be present.
select name, exists (
  select 1 from pg_extension e where e.extname = expected.name
) as installed
from (values ('pg_cron'), ('pg_net')) expected(name);

-- Requires pg_cron. Both named jobs should exist and be active in Frankfurt.
select jobname, schedule, active
from cron.job
where jobname in ('retry-phone-notifications', 'finalize-community-removal-votes')
order by jobname;

-- All three triggers should exist and be enabled (normally enabled = 'O').
select expected.name, t.tgenabled as enabled
from (values
  ('auth.users', 'on_auth_user_created'),
  ('auth.users', 'auth_users_enforce_email_change'),
  ('public.push_deliveries', 'send_phone_notifications')
) expected(table_name, name)
left join pg_trigger t
  on t.tgrelid = to_regclass(expected.table_name) and t.tgname = expected.name;

-- Each name should have exactly one stored secret. Values are never read.
select expected.name, count(s.id) = 1 as configured_once
from (values ('push_app_origin'), ('push_delivery_secret')) expected(name)
left join vault.secrets s on s.name = expected.name
group by expected.name
order by expected.name;

-- All listed application tables should exist and have RLS enabled.
select expected.table_name, coalesce(c.relrowsecurity, false) as rls_enabled
from unnest(array[
  'profiles', 'communities', 'community_members', 'community_announcements',
  'community_events', 'community_event_rsvps', 'event_participant_notes',
  'notifications', 'push_subscriptions', 'push_deliveries',
  'course_spaces', 'course_members', 'course_exams', 'course_scores',
  'removal_proposals', 'removal_electorate', 'removal_ballots',
  'community_removal_blocks', 'community_moderation_log'
]) expected(table_name)
left join pg_class c on c.oid = to_regclass(format('public.%I', expected.table_name))
order by expected.table_name;
