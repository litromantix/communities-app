-- Run once after 0009. Only platform admins suspend/restore communities.
alter table public.communities
  add column suspension_reason text,
  add column suspended_at timestamptz;

-- New requests cannot spoof moderation or review metadata.
revoke insert on public.communities from anon, authenticated;
grant insert (university_id,name,description,category,tags,icon,color,created_by)
  on public.communities to authenticated;

create table public.community_moderation_log (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  decision text not null check (decision in ('suspend','restore')),
  reason text not null check (char_length(trim(reason)) between 10 and 1000 and reason ~ '[^[:space:]]'),
  performed_by uuid not null references public.profiles(id),
  performed_at timestamptz not null default now()
);
create index community_moderation_history_idx
  on public.community_moderation_log(community_id,performed_at desc,id desc);
alter table public.community_moderation_log enable row level security;
revoke all on public.community_moderation_log from public, anon, authenticated;
grant select on public.community_moderation_log to authenticated;
create policy "Only platform admins can read moderation history"
  on public.community_moderation_log for select to authenticated
  using ((select public.is_platform_admin()));

create policy "Members can see suspended communities"
  on public.communities for select to authenticated
  using (status='suspended' and exists (
    select 1 from public.community_members m
    where m.community_id=communities.id and m.user_id=(select auth.uid())
  ));

create function public.moderate_community(target_community uuid, decision text, explanation text)
returns void language plpgsql security definer set search_path = '' as $$
declare current_status public.community_status;
begin
  if auth.uid() is null or not public.is_platform_admin() then
    raise exception 'Only platform admins can moderate communities' using errcode='42501';
  end if;
  if decision is null or decision not in ('suspend','restore')
    or explanation is null or char_length(trim(explanation)) not between 10 and 1000
    or explanation !~ '[^[:space:]]' then
    raise exception 'Choose suspend or restore and provide a reason of 10-1000 characters' using errcode='22023';
  end if;
  -- Same community lock used by handover and vote finalization. Stale/repeated
  -- requests cannot create duplicate history entries or skip approval.
  select c.status into current_status from public.communities c
    where c.id=target_community for update;
  if not found then raise exception 'Community not found' using errcode='P0002'; end if;
  if (decision='suspend' and current_status<>'approved')
    or (decision='restore' and current_status<>'suspended') then
    raise exception 'Community status has changed; refresh before moderating' using errcode='55000';
  end if;
  update public.communities
    set status=case when decision='suspend' then 'suspended' else 'approved' end::public.community_status,
        suspension_reason=case when decision='suspend' then trim(explanation) else null end,
        suspended_at=case when decision='suspend' then now() else null end
    where id=target_community;
  insert into public.community_moderation_log(community_id,decision,reason,performed_by)
    values(target_community,decision,trim(explanation),auth.uid());
end $$;
revoke all on function public.moderate_community(uuid,text,text) from public,anon;
grant execute on function public.moderate_community(uuid,text,text) to authenticated;
