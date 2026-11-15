-- Run once after 0007. Admin handover changes roles, not the creator record.
-- There is deliberately no permission to remove another member.
revoke update on public.community_members from anon, authenticated;

-- Check the role on the row being deleted. A concurrent role change is then
-- rechecked against that row, rather than a stale helper-function snapshot.
drop policy "Users can leave communities" on public.community_members;
create policy "Users can leave communities"
  on public.community_members for delete to authenticated
  using (user_id = (select auth.uid()) and role = 'member');

create function public.transfer_community_admin(target_community uuid, new_admin uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  community_state public.community_status;
begin
  if actor is null then
    raise exception 'Sign in before transferring admin access' using errcode = '42501';
  end if;
  if new_admin is null or new_admin = actor then
    raise exception 'Choose another existing member' using errcode = '22023';
  end if;

  -- Serializes handovers and community approval/suspension changes.
  select c.status into community_state from public.communities c
    where c.id = target_community for update;
  if not found then
    raise exception 'Community not found' using errcode = 'P0002';
  end if;
  if community_state <> 'approved' then
    raise exception 'Only approved communities can transfer admin access' using errcode = '55000';
  end if;

  -- Lock both memberships in a consistent order, including against leave.
  perform m.user_id from public.community_members m
    where m.community_id = target_community and m.user_id in (actor, new_admin)
    order by m.user_id for update;

  if not exists (
    select 1 from public.community_members m where m.community_id = target_community
      and m.user_id = actor and m.role = 'admin'
  ) then
    raise exception 'Only the current community admin can transfer access' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.community_members m where m.community_id = target_community
      and m.user_id = new_admin and m.role = 'member'
  ) then
    raise exception 'The selected person must still be a regular member' using errcode = '22023';
  end if;

  -- Both changes commit together; the count and membership dates are preserved.
  update public.community_members set role = 'admin'
    where community_id = target_community and user_id = new_admin;
  update public.community_members set role = 'member'
    where community_id = target_community and user_id = actor;
end;
$$;

revoke all on function public.transfer_community_admin(uuid, uuid) from public, anon;
grant execute on function public.transfer_community_admin(uuid, uuid) to authenticated;
