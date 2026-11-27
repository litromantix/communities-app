-- Run once after 0013. Opt-in devices and an asynchronous delivery queue.
-- Webhook/Cron setup is documented in docs/push-notifications.md.

-- One shared access check for inbox reads and background push delivery.
create function public._notification_visible_to(item public.notifications, recipient uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select item.user_id=recipient and case
    when item.kind='community_request' then exists(select 1 from public.profiles p where p.id=recipient and p.is_platform_admin)
      and exists(select 1 from public.communities c where c.id=item.community_id and c.status='pending')
    when item.kind='community_review' then exists(select 1 from public.communities c where c.id=item.community_id and c.created_by=recipient)
    when item.kind='admin_removal_review' then exists(select 1 from public.profiles p where p.id=recipient and p.is_platform_admin)
      and exists(select 1 from public.removal_proposals p join public.communities c on c.id=p.community_id where p.id=item.proposal_id and p.status='pending_review' and c.status='approved')
    else exists(select 1 from public.communities c join public.community_members m on m.community_id=c.id
      where c.id=item.community_id and c.status='approved' and m.user_id=recipient
        and (item.kind<>'event_note' or m.role='admin')
        and (item.kind<>'event_reply' or (item.note_author_id=recipient and exists(select 1 from public.event_participant_notes n where n.event_id=item.event_id and n.user_id=recipient and n.reply is not null)))
        and (item.kind not in ('event_updated','event_cancelled') or exists(select 1 from public.community_event_rsvps r where r.event_id=item.event_id and r.user_id=recipient)))
    end;
$$;
revoke all on function public._notification_visible_to(public.notifications,uuid) from public,anon,authenticated;
create or replace function public.notification_visible(item public.notifications)
returns boolean language sql stable security definer set search_path='' as $$
  select public._notification_visible_to(item,auth.uid());
$$;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid not null,
  endpoint text not null unique check(char_length(endpoint)<=4096 and endpoint ~ '^https://(fcm[.]googleapis[.]com|web[.]push[.]apple[.]com|[a-z0-9-]+[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]notify[.]windows[.]com)/[^[:space:]]+$'),
  p256dh text not null check(p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth_key text not null check(auth_key ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public,anon,authenticated;
grant select(id,user_id,endpoint,session_id),delete on public.push_subscriptions to authenticated;
create policy "Users can inspect their push devices" on public.push_subscriptions for select to authenticated using(user_id=(select auth.uid()));
create policy "Users can remove their push devices" on public.push_subscriptions for delete to authenticated using(user_id=(select auth.uid()));

create function public.register_push_device(push_endpoint text, public_key text, auth_secret text)
returns uuid language plpgsql security definer set search_path='' as $$
declare device uuid; sid uuid; claims jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
  claims:=nullif(current_setting('request.jwt.claims',true),'')::jsonb;
  if coalesce(claims->>'session_id','') !~ '^[0-9a-fA-F-]{36}$' then raise exception 'A signed-in session is required' using errcode='42501'; end if;
  sid:=(claims->>'session_id')::uuid;
  -- Serialize device limits for the same account.
  perform 1 from public.profiles where id=auth.uid() for update;
  if (select count(*) from public.push_subscriptions where user_id=auth.uid())>=10
    and not exists(select 1 from public.push_subscriptions where user_id=auth.uid() and endpoint=push_endpoint) then
    raise exception 'Remove an old device before adding another' using errcode='22023';
  end if;
  insert into public.push_subscriptions(user_id,session_id,endpoint,p256dh,auth_key)
    values(auth.uid(),sid,push_endpoint,public_key,auth_secret)
    on conflict(endpoint) do update set session_id=excluded.session_id,p256dh=excluded.p256dh,auth_key=excluded.auth_key
      where push_subscriptions.user_id=auth.uid()
    returning id into device;
  if device is null then raise exception 'This subscription belongs to another account' using errcode='42501'; end if;
  return device;
end $$;
revoke all on function public.register_push_device(text,text,text) from public,anon;
grant execute on function public.register_push_device(text,text,text) to authenticated;

create table public.push_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  status text not null default 'pending' check(status in ('pending','processing','sent','skipped','failed')),
  attempts int not null default 0,
  claim_token uuid,
  locked_until timestamptz,
  next_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(notification_id,subscription_id)
);
create index push_deliveries_pending_idx on public.push_deliveries(next_attempt_at) where status in ('pending','processing');
alter table public.push_deliveries enable row level security;
revoke all on public.push_deliveries from public,anon,authenticated;
grant all on public.push_subscriptions,public.push_deliveries to service_role;

create function public.queue_notification_push()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.push_deliveries(notification_id,subscription_id)
    select new.id,s.id from public.push_subscriptions s where s.user_id=new.user_id;
  return new;
end $$;
revoke all on function public.queue_notification_push() from public,anon,authenticated;
create trigger queue_notification_push after insert on public.notifications for each row execute function public.queue_notification_push();

create function public.claim_push_delivery(target uuid)
returns table(notification_id uuid,subscription_id uuid,endpoint text,p256dh text,auth_key text,claim_token uuid)
language plpgsql security definer set search_path='' as $$
declare job public.push_deliveries; notice public.notifications; device public.push_subscriptions; active boolean; token uuid;
begin
  select * into job from public.push_deliveries where id=target for update skip locked;
  if not found or job.status in ('sent','skipped','failed') or job.attempts>=5
    or job.next_attempt_at>now() or (job.status='processing' and job.locked_until>now()) then return; end if;
  select * into notice from public.notifications n where n.id=job.notification_id;
  select * into device from public.push_subscriptions s where s.id=job.subscription_id;
  if notice.id is null or device.id is null or notice.user_id<>device.user_id or notice.read_at is not null
    or notice.created_at<now()-interval '24 hours' or not coalesce(public._notification_visible_to(notice,device.user_id),false) then
    update public.push_deliveries set status='skipped' where id=target; return;
  end if;
  -- Fail closed if Auth sessions cannot be checked. Sign-out deletes the row.
  if to_regclass('auth.sessions') is null then raise exception 'Auth session verification unavailable' using errcode='55000'; end if;
  execute 'select exists(select 1 from auth.sessions where id=$1 and user_id=$2)' into active using device.session_id,device.user_id;
  if not active then delete from public.push_subscriptions where id=device.id; return; end if;
  token:=gen_random_uuid();
  update public.push_deliveries set status='processing',attempts=attempts+1,claim_token=token,locked_until=now()+interval '90 seconds' where id=target;
  return query select notice.id,device.id,device.endpoint,device.p256dh,device.auth_key,token;
end $$;

create function public.finish_push_delivery(target uuid,token uuid,outcome text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if outcome not in ('sent','retry','failed') then raise exception 'Invalid outcome' using errcode='22023'; end if;
  update public.push_deliveries set status=case when outcome='retry' and attempts<5 then 'pending' when outcome='retry' then 'failed' else outcome end,
    locked_until=null,claim_token=null,next_attempt_at=now()+make_interval(secs=>least(960,60*(2^greatest(0,attempts-1)))::int)
    where id=target and claim_token=token and status='processing';
end $$;
create function public.pending_push_deliveries()
returns table(id uuid) language plpgsql security definer set search_path='' as $$
begin
  update public.push_deliveries d set status='failed',claim_token=null,locked_until=null
    where d.status='processing' and d.attempts>=5 and d.locked_until<=now();
  return query select d.id from public.push_deliveries d where d.attempts<5 and d.next_attempt_at<=now()
    and (d.status='pending' or (d.status='processing' and d.locked_until<=now())) order by d.next_attempt_at,d.id limit 10;
end;
$$;
revoke all on function public.claim_push_delivery(uuid),public.finish_push_delivery(uuid,uuid,text),public.pending_push_deliveries() from public,anon,authenticated;
grant execute on function public.claim_push_delivery(uuid),public.finish_push_delivery(uuid,uuid,text),public.pending_push_deliveries() to service_role;
