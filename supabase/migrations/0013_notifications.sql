-- Run once after 0012_event_participant_notes.sql. In-app notifications only.
-- Triggers cover API writes as well as the app; no client can create alerts.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check(kind in ('announcement','event_created','event_updated','event_cancelled','event_note','event_reply','community_request','community_review','admin_removal_review')),
  community_id uuid not null references public.communities(id) on delete cascade,
  event_id uuid references public.community_events(id) on delete cascade,
  announcement_id uuid references public.community_announcements(id) on delete cascade,
  proposal_id uuid references public.removal_proposals(id) on delete cascade,
  note_author_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  foreign key(event_id,note_author_id) references public.event_participant_notes(event_id,user_id) on delete cascade
);
create index notifications_inbox_idx on public.notifications(user_id,created_at desc,id desc);
create index notifications_unread_idx on public.notifications(user_id) where read_at is null;
alter table public.notifications enable row level security;
revoke all on public.notifications from public,anon,authenticated;
grant select on public.notifications to authenticated;
grant update(read_at) on public.notifications to authenticated;

-- Recheck access at read time: leaving, suspension, role changes and resolving
-- a queue item must not leave private or stale work accessible through alerts.
create function public.notification_visible(item public.notifications)
returns boolean language sql stable security definer set search_path='' as $$
  select item.user_id=auth.uid() and case
    when item.kind='community_request' then public.is_platform_admin()
      and exists(select 1 from public.communities c where c.id=item.community_id and c.status='pending')
    when item.kind='community_review' then exists(select 1 from public.communities c where c.id=item.community_id and c.created_by=auth.uid())
    when item.kind='admin_removal_review' then public.is_platform_admin()
      and exists(select 1 from public.removal_proposals p join public.communities c on c.id=p.community_id
        where p.id=item.proposal_id and p.status='pending_review' and c.status='approved')
    else exists(
      select 1 from public.communities c join public.community_members m on m.community_id=c.id
      where c.id=item.community_id and c.status='approved' and m.user_id=auth.uid()
        and (item.kind<>'event_note' or m.role='admin')
        and (item.kind<>'event_reply' or (item.note_author_id=auth.uid() and exists(
          select 1 from public.event_participant_notes n where n.event_id=item.event_id and n.user_id=auth.uid() and n.reply is not null)))
        and (item.kind not in ('event_updated','event_cancelled') or exists(
          select 1 from public.community_event_rsvps r where r.event_id=item.event_id and r.user_id=auth.uid()))
    ) end;
$$;
revoke all on function public.notification_visible(public.notifications) from public,anon;
grant execute on function public.notification_visible(public.notifications) to authenticated;
create policy "Users can read their accessible notifications" on public.notifications for select to authenticated
  using(user_id=(select auth.uid()) and public.notification_visible(notifications));
create policy "Users can mark their accessible notifications read" on public.notifications for update to authenticated
  using(user_id=(select auth.uid()) and public.notification_visible(notifications))
  with check(user_id=(select auth.uid()) and public.notification_visible(notifications));

create function public.notify_community_activity()
returns trigger language plpgsql security definer set search_path='' as $$
declare notification_kind text;
begin
  if tg_table_name='community_announcements' then
    insert into public.notifications(user_id,kind,community_id,announcement_id)
      select m.user_id,'announcement',new.community_id,new.id from public.community_members m
      where m.community_id=new.community_id and m.user_id<>new.author_id;
  elsif tg_table_name='community_events' then
    if new.starts_at<=now() then return new; end if;
    if tg_op='INSERT' then
      insert into public.notifications(user_id,kind,community_id,event_id)
        select m.user_id,'event_created',new.community_id,new.id from public.community_members m
        where m.community_id=new.community_id and m.user_id<>new.created_by;
    elsif (new.title,new.description,new.location,new.starts_at,new.status) is distinct from (old.title,old.description,old.location,old.starts_at,old.status) then
      notification_kind:=case when new.status='cancelled' then 'event_cancelled' else 'event_updated' end;
      insert into public.notifications(user_id,kind,community_id,event_id)
        select r.user_id,notification_kind,new.community_id,new.id from public.community_event_rsvps r
        where r.event_id=new.id and r.user_id is distinct from auth.uid();
    end if;
  elsif tg_table_name='event_participant_notes' then
    if tg_op='INSERT' or new.message is distinct from old.message then
      insert into public.notifications(user_id,kind,community_id,event_id,note_author_id)
        select m.user_id,'event_note',new.community_id,new.event_id,new.user_id from public.community_members m
        where m.community_id=new.community_id and m.role='admin' and m.user_id<>new.user_id;
    end if;
    if tg_op='UPDATE' and new.reply is not null and (new.reply,new.replied_by) is distinct from (old.reply,old.replied_by)
      and new.user_id is distinct from new.replied_by then
      insert into public.notifications(user_id,kind,community_id,event_id,note_author_id)
        values(new.user_id,'event_reply',new.community_id,new.event_id,new.user_id);
    end if;
  elsif tg_table_name='communities' then
    if tg_op='INSERT' and new.status='pending' then
      insert into public.notifications(user_id,kind,community_id)
        select p.id,'community_request',new.id from public.profiles p where p.is_platform_admin;
    elsif tg_op='UPDATE' and old.status='pending' and new.status in ('approved','rejected') then
      insert into public.notifications(user_id,kind,community_id) values(new.created_by,'community_review',new.id);
    end if;
  elsif tg_table_name='removal_proposals' then
    if new.status='pending_review' and old.status is distinct from new.status then
      insert into public.notifications(user_id,kind,community_id,proposal_id)
        select p.id,'admin_removal_review',new.community_id,new.id from public.profiles p where p.is_platform_admin;
    end if;
  end if;
  return new;
end $$;
revoke all on function public.notify_community_activity() from public,anon,authenticated;
create trigger notify_new_announcement after insert on public.community_announcements for each row execute function public.notify_community_activity();
create trigger notify_event_activity after insert or update on public.community_events for each row execute function public.notify_community_activity();
create trigger notify_event_notes after insert or update on public.event_participant_notes for each row execute function public.notify_community_activity();
create trigger notify_community_reviews after insert or update on public.communities for each row execute function public.notify_community_activity();
create trigger notify_admin_removal_review after update on public.removal_proposals for each row execute function public.notify_community_activity();

create function public.list_notifications(before_time timestamptz default null,before_id uuid default null)
returns table(id uuid,kind text,community_id uuid,event_id uuid,announcement_id uuid,created_at timestamptz,read_at timestamptz,community_name text)
language sql stable security invoker set search_path='' as $$
  select n.id,n.kind,n.community_id,n.event_id,n.announcement_id,n.created_at,n.read_at,c.name
  from public.notifications n join public.communities c on c.id=n.community_id
  where n.user_id=(select auth.uid()) and (before_time is null or (n.created_at,n.id)<(before_time,before_id))
  order by n.created_at desc,n.id desc limit 31;
$$;
revoke all on function public.list_notifications(timestamptz,uuid) from public,anon;
grant execute on function public.list_notifications(timestamptz,uuid) to authenticated;
