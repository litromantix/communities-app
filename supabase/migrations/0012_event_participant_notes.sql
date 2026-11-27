-- Run once after 0011. Private participant questions/preferences and organizer
-- replies. These notes do not change attendance or grant guest access.
create table public.event_participant_notes (
  event_id uuid not null,
  community_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (char_length(trim(message)) between 1 and 1000 and message ~ '[^[:space:]]'),
  reply text check (char_length(trim(reply)) between 1 and 1000 and reply ~ '[^[:space:]]'),
  replied_by uuid references public.profiles(id) on delete set null,
  replied_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key(event_id,user_id),
  foreign key(event_id,community_id) references public.community_events(id,community_id) on delete cascade,
  foreign key(community_id,user_id) references public.community_members(community_id,user_id) on delete cascade
);
create index event_participant_notes_member_idx on public.event_participant_notes(community_id,user_id);
alter table public.event_participant_notes enable row level security;
revoke all on public.event_participant_notes from public,anon,authenticated;
grant select on public.event_participant_notes to authenticated;
create policy "Participants and current community admins can read event notes"
  on public.event_participant_notes for select to authenticated using (
    exists(select 1 from public.community_events e where e.id=event_id)
    and (user_id=(select auth.uid()) or public.can_manage_community_announcements(community_id))
  );

create function public.save_event_note(target_event uuid, note text)
returns void language plpgsql security definer set search_path = '' as $$
declare item public.community_events; target_community uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
  if note is null or char_length(note)>1000 then raise exception 'Notes must be up to 1000 characters' using errcode='22023'; end if;
  select community_id into target_community from public.community_events where id=target_event;
  perform 1 from public.communities where id=target_community and status='approved' for share;
  if not found then raise exception 'Community unavailable' using errcode='42501'; end if;
  select * into item from public.community_events where id=target_event for share;
  if not found or not exists(select 1 from public.community_members where community_id=target_community and user_id=auth.uid()) then
    raise exception 'Join the community first' using errcode='42501';
  end if;
  -- Authors can remove their own note even when an event is cancelled or past.
  if note !~ '[^[:space:]]' then
    delete from public.event_participant_notes where event_id=item.id and user_id=auth.uid();
    return;
  end if;
  if item.status<>'scheduled' or item.starts_at<=now() then
    raise exception 'This event is no longer accepting notes' using errcode='55000';
  end if;
  insert into public.event_participant_notes(event_id,community_id,user_id,message)
    values(item.id,item.community_id,auth.uid(),trim(note))
    on conflict(event_id,user_id) do update set message=excluded.message,
      reply=case when event_participant_notes.message=excluded.message then event_participant_notes.reply else null end,
      replied_by=case when event_participant_notes.message=excluded.message then event_participant_notes.replied_by else null end,
      replied_at=case when event_participant_notes.message=excluded.message then event_participant_notes.replied_at else null end,
      updated_at=clock_timestamp();
end $$;

create function public.reply_to_event_note(target_event uuid, participant uuid, expected_updated_at timestamptz, response text)
returns void language plpgsql security definer set search_path = '' as $$
declare item public.community_events; target_community uuid; current_note public.event_participant_notes;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
  if response is null or char_length(trim(response)) not between 1 and 1000 or response !~ '[^[:space:]]' then
    raise exception 'Reply must be 1-1000 characters' using errcode='22023';
  end if;
  select community_id into target_community from public.community_events where id=target_event;
  perform 1 from public.communities where id=target_community and status='approved' for share;
  if not found or not public.can_manage_community_announcements(target_community) then
    raise exception 'Only current community admins can reply' using errcode='42501';
  end if;
  select * into item from public.community_events where id=target_event for share;
  if not found or item.status<>'scheduled' or item.starts_at<=now() then
    raise exception 'This event is no longer accepting replies' using errcode='55000';
  end if;
  select * into current_note from public.event_participant_notes where event_id=target_event and user_id=participant for update;
  if not found or expected_updated_at is null or current_note.updated_at<>expected_updated_at then
    raise exception 'This note has changed; refresh before replying' using errcode='55000';
  end if;
  update public.event_participant_notes set reply=trim(response),replied_by=auth.uid(),replied_at=now(),updated_at=clock_timestamp()
    where event_id=target_event and user_id=participant;
end $$;
revoke all on function public.save_event_note(uuid,text),public.reply_to_event_note(uuid,uuid,timestamptz,text) from public,anon;
grant execute on function public.save_event_note(uuid,text),public.reply_to_event_note(uuid,uuid,timestamptz,text) to authenticated;

drop function public.list_community_events(uuid);
create function public.list_community_events(target uuid)
returns table (
  id uuid,community_id uuid,title text,description text,location text,starts_at timestamptz,
  status text,going_count bigint,is_going boolean,my_note jsonb,note_count bigint
)
language sql stable security invoker set search_path = '' as $$
  select e.id,e.community_id,e.title,e.description,e.location,e.starts_at,e.status,
    (select count(*) from public.community_event_rsvps r where r.event_id=e.id),
    exists(select 1 from public.community_event_rsvps r where r.event_id=e.id and r.user_id=(select auth.uid())),
    (select jsonb_build_object('message',n.message,'reply',n.reply,'updated_at',n.updated_at)
      from public.event_participant_notes n where n.event_id=e.id and n.user_id=(select auth.uid())),
    (select count(*) from public.event_participant_notes n where n.event_id=e.id)
  from public.community_events e where e.community_id=target and e.starts_at>now()
  order by e.starts_at,e.id limit 20;
$$;
revoke all on function public.list_community_events(uuid) from public,anon;
grant execute on function public.list_community_events(uuid) to authenticated;
