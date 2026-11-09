-- Joining and leaving communities.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

-- Membership rules live in these two functions so they're easy to change
-- (e.g. private communities, join requests, member limits).

-- Anyone at the community's university can join an approved community.
create or replace function public.can_join_community(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.communities c
    join public.profiles p on p.id = auth.uid()
    where c.id = target
      and c.status = 'approved'
      and c.university_id = p.university_id
  );
$$;

-- Members can always leave. The community admin can't, for now: admin
-- handover isn't decided yet, and leaving would leave the community without one.
create or replace function public.can_leave_community(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.community_members m
    where m.community_id = target
      and m.user_id = auth.uid()
      and m.role = 'member'
  );
$$;

create policy "Users can join communities"
  on public.community_members for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and role = 'member'
    and public.can_join_community(community_id)
  );

-- Users can only remove themselves. Community admins can't remove others.
create policy "Users can leave communities"
  on public.community_members for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    and public.can_leave_community(community_id)
  );
