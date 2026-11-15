-- Run once after 0008. Private ballots; admin removals always need platform review.
-- Rejoining cannot forge the old membership timestamp to regain voter eligibility.
revoke insert on public.community_members from anon, authenticated;
grant insert (community_id, user_id) on public.community_members to authenticated;
alter table public.community_members alter column joined_at set default clock_timestamp();
create table public.removal_proposals (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  target_id uuid not null references public.profiles(id),
  target_joined_at timestamptz not null,
  target_was_admin boolean not null,
  proposed_by uuid not null references public.profiles(id),
  reason text not null check (char_length(trim(reason)) between 20 and 1000),
  response text check (char_length(response) <= 1000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '72 hours'),
  eligible_count int not null check (eligible_count >= 2),
  status text not null default 'voting' check (status in ('voting','rejected','removed','pending_review','kept','target_left')),
  yes_count int,
  resolved_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  review_note text
);
create unique index removal_one_active_target on public.removal_proposals(community_id,target_id)
  where status in ('voting','pending_review');
create index removal_deadlines_idx on public.removal_proposals(status,expires_at);
create index removal_community_history_idx on public.removal_proposals(community_id,created_at desc);
create table public.removal_electorate (
  proposal_id uuid not null references public.removal_proposals(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  joined_at timestamptz not null,
  primary key(proposal_id,user_id)
);
create table public.removal_ballots (
  proposal_id uuid not null,
  user_id uuid not null,
  support boolean not null,
  primary key(proposal_id,user_id),
  foreign key(proposal_id,user_id) references public.removal_electorate(proposal_id,user_id) on delete cascade
);
create table public.community_removal_blocks (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  blocked_until timestamptz not null,
  primary key(community_id,user_id)
);
-- No direct table access, including for community/platform admins. RPCs expose
-- only aggregate results and the caller's own ballot, never another user's vote.
alter table public.removal_proposals enable row level security;
alter table public.removal_electorate enable row level security;
alter table public.removal_ballots enable row level security;
alter table public.community_removal_blocks enable row level security;
revoke all on public.removal_proposals, public.removal_electorate,
  public.removal_ballots, public.community_removal_blocks from public, anon, authenticated;

create or replace function public.can_join_community(target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.communities c join public.profiles p on p.id=auth.uid()
    where c.id=target and c.status='approved' and c.university_id=p.university_id
      and not exists (select 1 from public.community_removal_blocks b
        where b.community_id=c.id and b.user_id=p.id and b.blocked_until > now())
  );
$$;

create function public.propose_member_removal(target_community uuid, target_member uuid, explanation text)
returns void language plpgsql security definer set search_path = '' as $$
declare target_row public.community_members; total int; proposal uuid; begin
  perform 1 from public.communities where id=target_community and status='approved' for update;
  if not found or auth.uid() is null or not exists(select 1 from public.community_members where community_id=target_community and user_id=auth.uid()) then
    raise exception 'Current membership in an approved community is required' using errcode='42501';
  end if;
  if target_member=auth.uid() or char_length(trim(explanation)) not between 20 and 1000 or explanation is null then
    raise exception 'Choose another member and provide a reason of 20-1000 characters' using errcode='22023';
  end if;
  select * into target_row from public.community_members where community_id=target_community and user_id=target_member for update;
  if not found then raise exception 'Target is no longer a member' using errcode='22023'; end if;
  if exists(select 1 from public.removal_proposals where community_id=target_community and target_id=target_member
    and (status in ('voting','pending_review') or (status in ('rejected','kept') and resolved_at > now()-interval '7 days'))) then
    raise exception 'An active proposal or seven-day cooldown already applies' using errcode='55000';
  end if;
  -- The snapshot is one statement; later joins/leaves never change its denominator.
  select count(*) into total from public.community_members where community_id=target_community and user_id<>target_member;
  if total<2 then raise exception 'At least two eligible voters are required' using errcode='22023'; end if;
  insert into public.removal_proposals(community_id,target_id,target_joined_at,target_was_admin,proposed_by,reason,eligible_count)
    values(target_community,target_member,target_row.joined_at,target_row.role='admin',auth.uid(),trim(explanation),total) returning id into proposal;
  insert into public.removal_electorate(proposal_id,user_id,joined_at)
    select proposal,user_id,joined_at from public.community_members where community_id=target_community and user_id<>target_member;
  -- Recalculate from the inserted snapshot, in case membership changed meanwhile.
  select count(*) into total from public.removal_electorate where proposal_id=proposal;
  if total<2 then raise exception 'At least two eligible voters are required' using errcode='22023'; end if;
  update public.removal_proposals set eligible_count=total where id=proposal;
end $$;

create function public.cast_removal_vote(proposal uuid, support_removal boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.removal_proposals; begin
  select * into p from public.removal_proposals where id=proposal for update;
  if not found or p.status<>'voting' or p.expires_at<=now() then
    raise exception 'Voting has closed' using errcode='55000'; end if;
  if support_removal is null or auth.uid() is null or not exists(
    select 1 from public.removal_electorate e join public.community_members m
      on m.user_id=e.user_id and m.community_id=p.community_id and m.joined_at=e.joined_at
    join public.communities c on c.id=m.community_id and c.status='approved'
    where e.proposal_id=proposal and e.user_id=auth.uid()
  ) then raise exception 'You are not eligible to vote' using errcode='42501'; end if;
  insert into public.removal_ballots(proposal_id,user_id,support) values(proposal,auth.uid(),support_removal)
    on conflict(proposal_id,user_id) do update set support=excluded.support;
end $$;

create function public.respond_to_removal(proposal uuid, statement text)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.removal_proposals; begin
  select * into p from public.removal_proposals where id=proposal for update;
  if not found or p.status<>'voting' or p.expires_at<=now() then raise exception 'Responses have closed' using errcode='55000'; end if;
  if auth.uid() is null or p.target_id<>auth.uid() or not exists(select 1 from public.community_members m
    join public.communities c on c.id=m.community_id and c.status='approved'
    where m.community_id=p.community_id and m.user_id=auth.uid() and m.joined_at=p.target_joined_at) then
    raise exception 'Only the affected current member can respond' using errcode='42501'; end if;
  if statement is null or char_length(trim(statement)) not between 1 and 1000 then raise exception 'Response must be 1-1000 characters' using errcode='22023'; end if;
  update public.removal_proposals set response=trim(statement) where id=proposal;
end $$;

-- Internal finalizer: no client EXECUTE permission. Called by an authorized
-- wrapper, platform review, or the service/cron worker. Community lock comes first.
create function public._finalize_removal_vote(proposal uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.removal_proposals; c uuid; target_row public.community_members; votes int; begin
  select community_id into c from public.removal_proposals where id=proposal;
  perform 1 from public.communities where id=c and status='approved' for update;
  if not found then raise exception 'Community is unavailable' using errcode='55000'; end if;
  select * into p from public.removal_proposals where id=proposal for update;
  if p.status<>'voting' then return; end if;
  if p.expires_at>now() then raise exception 'Voting has not closed' using errcode='55000'; end if;
  select count(*) into votes from public.removal_ballots where proposal_id=proposal and support;
  update public.removal_proposals set yes_count=votes where id=proposal;
  if votes<=p.eligible_count/2 then
    update public.removal_proposals set status='rejected',resolved_at=now() where id=proposal; return;
  end if;
  select * into target_row from public.community_members where community_id=c and user_id=p.target_id for update;
  if not found or target_row.joined_at<>p.target_joined_at then
    update public.removal_proposals set status='target_left',resolved_at=now() where id=proposal; return;
  end if;
  -- An admin at proposal creation OR at execution can never be auto-removed.
  if p.target_was_admin or target_row.role='admin' then
    update public.removal_proposals set status='pending_review' where id=proposal; return;
  end if;
  delete from public.community_members where community_id=c and user_id=p.target_id;
  insert into public.community_removal_blocks values(c,p.target_id,now()+interval '7 days')
    on conflict(community_id,user_id) do update set blocked_until=excluded.blocked_until;
  update public.removal_proposals set status='removed',resolved_at=now() where id=proposal;
end $$;
revoke all on function public._finalize_removal_vote(uuid) from public,anon,authenticated;

create function public.finalize_removal_vote(proposal uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.removal_proposals p
    where p.id=proposal and (public.is_platform_admin() or exists(select 1 from public.community_members m where m.community_id=p.community_id and m.user_id=auth.uid()))) then
    raise exception 'Current membership is required' using errcode='42501'; end if;
  perform public._finalize_removal_vote(proposal);
end $$;

create function public.review_admin_removal(proposal uuid, remove_member boolean, replacement uuid, note text)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.removal_proposals; c uuid; target_row public.community_members; begin
  if not public.is_platform_admin() then raise exception 'Platform admin access is required' using errcode='42501'; end if;
  if remove_member is null or note is null or char_length(trim(note)) not between 10 and 1000 then
    raise exception 'Provide a decision and a review note of 10-1000 characters' using errcode='22023'; end if;
  perform public._finalize_removal_vote(proposal);
  select * into p from public.removal_proposals where id=proposal for update;
  if p.status='target_left' then
    update public.removal_proposals set reviewed_by=auth.uid(),review_note=trim(note) where id=proposal;
    return;
  end if;
  if p.status<>'pending_review' then raise exception 'This proposal is not awaiting review' using errcode='55000'; end if;
  c:=p.community_id;
  perform user_id from public.community_members where community_id=c order by user_id for update;
  select * into target_row from public.community_members where community_id=c and user_id=p.target_id;
  if not found or target_row.joined_at<>p.target_joined_at then
    update public.removal_proposals set status='target_left',resolved_at=now(),reviewed_by=auth.uid(),review_note=trim(note) where id=proposal; return;
  end if;
  if not remove_member then
    update public.removal_proposals set status='kept',resolved_at=now(),reviewed_by=auth.uid(),review_note=trim(note) where id=proposal; return;
  end if;
  if target_row.role='admin' then
    if replacement is null or replacement=p.target_id or not exists(select 1 from public.community_members where community_id=c and user_id=replacement and role='member') then
      raise exception 'Choose an existing regular member as replacement admin' using errcode='22023'; end if;
    update public.community_members set role='admin' where community_id=c and user_id=replacement;
  end if;
  delete from public.community_members where community_id=c and user_id=p.target_id;
  insert into public.community_removal_blocks values(c,p.target_id,now()+interval '7 days')
    on conflict(community_id,user_id) do update set blocked_until=excluded.blocked_until;
  update public.removal_proposals set status='removed',resolved_at=now(),reviewed_by=auth.uid(),review_note=trim(note) where id=proposal;
end $$;

create function public.get_removal_proposals(target_community uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.community_members m join public.communities c on c.id=m.community_id
    where m.community_id=target_community and m.user_id=auth.uid() and c.status='approved') then
    raise exception 'Current community membership is required' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(result order by active desc,created_at desc) from (
    select (p.status in ('voting','pending_review')) as active, p.created_at, (to_jsonb(p)-'target_joined_at') || jsonb_build_object(
      'target_name',t.full_name,'proposer_name',a.full_name,
      'yes_count',case when p.expires_at<=now() then (select count(*) from public.removal_ballots b where b.proposal_id=p.id and b.support) else null end,
      'my_vote',(select b.support from public.removal_ballots b where b.proposal_id=p.id and b.user_id=auth.uid()),
      'eligible_to_vote',exists(select 1 from public.removal_electorate e join public.community_members m on m.user_id=e.user_id and m.community_id=p.community_id and m.joined_at=e.joined_at where e.proposal_id=p.id and e.user_id=auth.uid())
    ) as result from public.removal_proposals p join public.profiles t on t.id=p.target_id join public.profiles a on a.id=p.proposed_by
    where p.community_id=target_community order by (p.status in ('voting','pending_review')) desc,p.created_at desc limit 20
  ) q), '[]'::jsonb);
end $$;

create function public.get_admin_removal_reviews()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Platform admin access is required' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(result order by created_at) from (
    select p.created_at, (to_jsonb(p)-'target_joined_at') || jsonb_build_object(
      'target_name',t.full_name,'community_name',c.name,
      'yes_count',(select count(*) from public.removal_ballots b where b.proposal_id=p.id and b.support),
      'target_is_admin',exists(select 1 from public.community_members m where m.community_id=p.community_id and m.user_id=p.target_id and m.role='admin'),
      'candidates',coalesce((select jsonb_agg(jsonb_build_object('id',m.user_id,'full_name',pr.full_name)) from public.community_members m join public.profiles pr on pr.id=m.user_id where m.community_id=p.community_id and m.role='member' and m.user_id<>p.target_id),'[]'::jsonb)
    ) as result from public.removal_proposals p join public.profiles t on t.id=p.target_id join public.communities c on c.id=p.community_id
    where c.status='approved' and (p.status='pending_review' or (p.status='voting' and p.expires_at<=now()
      and (p.target_was_admin or exists(select 1 from public.community_members m where m.community_id=p.community_id and m.user_id=p.target_id and m.role='admin'))
      and (select count(*) from public.removal_ballots b where b.proposal_id=p.id and b.support)>p.eligible_count/2))
    order by p.created_at limit 50
  ) q), '[]'::jsonb);
end $$;

-- Optional automation. Clients cannot invoke this service worker. If pg_cron
-- is not enabled, members can finalize an overdue proposal in the interface.
create function public.finalize_due_removal_votes()
returns void language plpgsql security definer set search_path = '' as $$
declare item record; begin
  for item in select p.id from public.removal_proposals p join public.communities c on c.id=p.community_id where p.status='voting' and p.expires_at<=now() and c.status='approved' loop
    begin perform public._finalize_removal_vote(item.id);
    exception when others then raise warning 'Could not finalize proposal %: %',item.id,sqlstate;
    end;
  end loop;
end $$;
revoke all on function public.finalize_due_removal_votes() from public,anon,authenticated;
grant execute on function public.finalize_due_removal_votes() to service_role;

do $$ begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('finalize-community-removal-votes','*/5 * * * *','select public.finalize_due_removal_votes();');
  end if;
end $$;

revoke all on function public.propose_member_removal(uuid,uuid,text),public.cast_removal_vote(uuid,boolean),
  public.respond_to_removal(uuid,text),public.finalize_removal_vote(uuid),public.review_admin_removal(uuid,boolean,uuid,text),
  public.get_removal_proposals(uuid),public.get_admin_removal_reviews() from public,anon;
grant execute on function public.propose_member_removal(uuid,uuid,text),public.cast_removal_vote(uuid,boolean),
  public.respond_to_removal(uuid,text),public.finalize_removal_vote(uuid),public.review_admin_removal(uuid,boolean,uuid,text),
  public.get_removal_proposals(uuid),public.get_admin_removal_reviews() to authenticated;
