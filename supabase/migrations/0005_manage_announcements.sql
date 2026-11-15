-- Run once after 0004. Community admins can edit or delete announcements.
-- Author, community, ID, and publication time remain immutable to clients.
alter table public.community_announcements add column updated_at timestamptz;

create trigger community_announcements_set_updated_at
  before update on public.community_announcements
  for each row execute function public.set_updated_at();

create or replace function public.can_manage_community_announcements(target uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.communities c
    join public.community_members m on m.community_id = c.id
    where c.id = target
      and c.status = 'approved'
      and m.user_id = (select auth.uid())
      and m.role = 'admin'
  );
$$;

revoke all on function public.can_manage_community_announcements(uuid) from public, anon;
grant execute on function public.can_manage_community_announcements(uuid) to authenticated;

grant update (title, body) on public.community_announcements to authenticated;
grant delete on public.community_announcements to authenticated;

create policy "Community admins can edit announcements"
  on public.community_announcements for update
  to authenticated
  using (public.can_manage_community_announcements(community_id))
  with check (public.can_manage_community_announcements(community_id));

create policy "Community admins can delete announcements"
  on public.community_announcements for delete
  to authenticated
  using (public.can_manage_community_announcements(community_id));
