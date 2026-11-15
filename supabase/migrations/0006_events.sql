-- Run once after 0005. Members read events and RSVP; community admins manage them.
create table public.community_events (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  title text not null check (char_length(title) between 3 and 120 and title ~ '[^[:space:]]'),
  description text not null check (char_length(description) between 1 and 3000 and description ~ '[^[:space:]]'),
  location text not null check (char_length(location) between 1 and 200 and location ~ '[^[:space:]]'),
  starts_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  unique (id, community_id)
);
create index community_events_upcoming_idx on public.community_events(community_id, starts_at, id);
create trigger community_events_set_updated_at before update on public.community_events
  for each row execute function public.set_updated_at();
alter table public.community_events enable row level security;
revoke all on public.community_events from anon, authenticated;
grant select on public.community_events to authenticated;
grant insert (community_id, created_by, title, description, location, starts_at)
  on public.community_events to authenticated;
grant update (title, description, location, starts_at, status)
  on public.community_events to authenticated;

create policy "Members can read community events" on public.community_events for select to authenticated
using (
  exists (select 1 from public.communities c where c.id = community_id and c.status = 'approved')
  and exists (select 1 from public.community_members m where m.community_id = community_events.community_id and m.user_id = (select auth.uid()))
);
create policy "Community admins can create future events" on public.community_events for insert to authenticated
with check (
  created_by = (select auth.uid()) and status = 'scheduled' and starts_at > now()
  and public.can_manage_community_announcements(community_id)
);
create policy "Community admins can edit or cancel future events" on public.community_events for update to authenticated
using (status = 'scheduled' and starts_at > now() and public.can_manage_community_announcements(community_id))
with check (starts_at > now() and public.can_manage_community_announcements(community_id));

create table public.community_event_rsvps (
  event_id uuid not null,
  community_id uuid not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key(event_id, user_id),
  foreign key(event_id, community_id) references public.community_events(id, community_id) on delete cascade,
  -- Leaving a community also removes its RSVPs, keeping attendee counts accurate.
  foreign key(community_id, user_id) references public.community_members(community_id, user_id) on delete cascade
);
create index community_event_rsvps_member_idx on public.community_event_rsvps(community_id, user_id);
alter table public.community_event_rsvps enable row level security;
revoke all on public.community_event_rsvps from anon, authenticated;
grant select, delete on public.community_event_rsvps to authenticated;
grant insert (event_id, community_id, user_id) on public.community_event_rsvps to authenticated;
create policy "Members can read event RSVPs" on public.community_event_rsvps for select to authenticated
using (exists (select 1 from public.community_events e where e.id = event_id));
create policy "Members can RSVP to future scheduled events" on public.community_event_rsvps for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.community_events e where e.id = event_id and e.community_id = community_event_rsvps.community_id and e.status = 'scheduled' and e.starts_at > now())
);
create policy "Members can remove their own RSVP" on public.community_event_rsvps for delete to authenticated
using (user_id = (select auth.uid()));

-- Reads use the caller's RLS policies. Counts reflect current members, without
-- downloading all attendees to the browser or maintaining a cached counter.
create function public.list_community_events(target uuid)
returns table (
  id uuid, community_id uuid, title text, description text, location text,
  starts_at timestamptz, status text, going_count bigint, is_going boolean
)
language sql stable security invoker set search_path = ''
as $$
  select e.id, e.community_id, e.title, e.description, e.location, e.starts_at, e.status,
    (select count(*) from public.community_event_rsvps r where r.event_id = e.id),
    exists (select 1 from public.community_event_rsvps r where r.event_id = e.id and r.user_id = (select auth.uid()))
  from public.community_events e
  where e.community_id = target and e.starts_at > now()
  order by e.starts_at, e.id
  limit 20;
$$;
revoke all on function public.list_community_events(uuid) from public, anon;
grant execute on function public.list_community_events(uuid) to authenticated;
