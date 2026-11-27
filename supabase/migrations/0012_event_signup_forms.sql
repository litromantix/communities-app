-- Run once after 0011. Optional signup questions; answers are private to
-- the respondent and current community admins, including via the API.
create function public.valid_event_questions(questions jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare question jsonb; seen text[] := '{}';
begin
  if jsonb_typeof(questions) <> 'array' or jsonb_array_length(questions) > 5 then return false; end if;
  for question in select value from jsonb_array_elements(questions) loop
    if jsonb_typeof(question) <> 'object'
      or jsonb_typeof(question->'id') is distinct from 'string'
      or (question->>'id') !~ '^[a-zA-Z0-9_-]{1,64}$'
      or (question->>'id') = any(seen)
      or jsonb_typeof(question->'label') is distinct from 'string'
      or char_length(trim(question->>'label')) not between 1 and 160
      or (question->>'label') !~ '[^[:space:]]'
      or jsonb_typeof(question->'required') is distinct from 'boolean' then return false; end if;
    seen := array_append(seen, question->>'id');
  end loop;
  return true;
end $$;

alter table public.community_events add column signup_questions jsonb not null default '[]'
  check (public.valid_event_questions(signup_questions));
grant insert (signup_questions), update (signup_questions) on public.community_events to authenticated;

create function public.freeze_event_signup_questions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.signup_questions is distinct from old.signup_questions and exists (
    select 1 from public.community_event_rsvps where event_id=old.id
  ) then
    raise exception 'Signup questions cannot change while people are going' using errcode='55000';
  end if;
  return new;
end $$;
create trigger community_events_freeze_signup_questions before update on public.community_events
  for each row execute function public.freeze_event_signup_questions();
revoke all on function public.freeze_event_signup_questions() from public,anon,authenticated;

create table public.event_signup_answers (
  event_id uuid not null,
  community_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers)='object'),
  updated_at timestamptz not null default now(),
  primary key(event_id,user_id),
  foreign key(event_id,user_id) references public.community_event_rsvps(event_id,user_id) on delete cascade,
  foreign key(event_id,community_id) references public.community_events(id,community_id) on delete cascade
);
create index event_signup_answers_community_idx on public.event_signup_answers(community_id,user_id);
alter table public.event_signup_answers enable row level security;
revoke all on public.event_signup_answers from public,anon,authenticated;
grant select on public.event_signup_answers to authenticated;
create policy "Students and community admins can read signup answers"
  on public.event_signup_answers for select to authenticated using (
    exists(select 1 from public.community_events e where e.id=event_id)
    and (user_id=(select auth.uid()) or public.can_manage_community_announcements(community_id))
  );

-- All joins go through one validated transaction, so direct API writes cannot
-- skip required questions or supply answers on behalf of another student.
revoke insert on public.community_event_rsvps from anon,authenticated;
revoke insert (event_id,community_id,user_id) on public.community_event_rsvps from anon,authenticated;
create function public.register_for_event(target_event uuid, responses jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare item public.community_events; question jsonb; answer text; key text; normalized jsonb := '{}'; target_community uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
  select community_id into target_community from public.community_events where id=target_event;
  perform 1 from public.communities where id=target_community and status='approved' for share;
  if not found then raise exception 'Community unavailable' using errcode='42501'; end if;
  select * into item from public.community_events where id=target_event for update;
  if not found or item.status<>'scheduled' or item.starts_at<=now() then
    raise exception 'Event is no longer accepting signups' using errcode='55000';
  end if;
  if not exists(select 1 from public.community_members where community_id=item.community_id and user_id=auth.uid()) then
    raise exception 'Join the community first' using errcode='42501';
  end if;
  if responses is null or jsonb_typeof(responses)<>'object' or octet_length(responses::text)>20000 then
    raise exception 'Invalid form responses' using errcode='22023';
  end if;
  for key in select jsonb_object_keys(responses) loop
    if not exists(select 1 from jsonb_array_elements(item.signup_questions) q where q->>'id'=key) then
      raise exception 'The signup form has changed; refresh it' using errcode='22023';
    end if;
  end loop;
  for question in select value from jsonb_array_elements(item.signup_questions) loop
    if responses ? (question->>'id') and jsonb_typeof(responses->(question->>'id'))<>'string' then
      raise exception 'Answers must be text' using errcode='22023';
    end if;
    answer := trim(coalesce(responses->>(question->>'id'),''));
    if char_length(answer)>500 or ((question->>'required')::boolean and (answer='' or answer !~ '[^[:space:]]')) then
      raise exception 'Complete required questions with answers up to 500 characters' using errcode='22023';
    end if;
    normalized := normalized || jsonb_build_object(question->>'id',answer);
  end loop;
  insert into public.community_event_rsvps(event_id,community_id,user_id)
    values(item.id,item.community_id,auth.uid()) on conflict do nothing;
  insert into public.event_signup_answers(event_id,community_id,user_id,answers)
    values(item.id,item.community_id,auth.uid(),normalized)
    on conflict(event_id,user_id) do update set answers=excluded.answers,updated_at=now();
end $$;
revoke all on function public.register_for_event(uuid,jsonb) from public,anon;
grant execute on function public.register_for_event(uuid,jsonb) to authenticated;

drop function public.list_community_events(uuid);
create function public.list_community_events(target uuid)
returns table (
  id uuid,community_id uuid,title text,description text,location text,starts_at timestamptz,
  status text,going_count bigint,is_going boolean,signup_questions jsonb,my_answers jsonb
)
language sql stable security invoker set search_path = '' as $$
  select e.id,e.community_id,e.title,e.description,e.location,e.starts_at,e.status,
    (select count(*) from public.community_event_rsvps r where r.event_id=e.id),
    exists(select 1 from public.community_event_rsvps r where r.event_id=e.id and r.user_id=(select auth.uid())),
    e.signup_questions,
    (select a.answers from public.event_signup_answers a where a.event_id=e.id and a.user_id=(select auth.uid()))
  from public.community_events e where e.community_id=target and e.starts_at>now()
  order by e.starts_at,e.id limit 20;
$$;
revoke all on function public.list_community_events(uuid) from public,anon;
grant execute on function public.list_community_events(uuid) to authenticated;
