-- Run once after 0014. Voluntary, named exam-score sharing in course spaces.
-- Course enrollment is self-declared. No link to university academic records.
create table public.course_spaces (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id),
  code text not null check (code ~ '^[A-Z]{2,8} [0-9]{2,4}[A-Z]?$'),
  title text not null check (char_length(trim(title)) between 3 and 120 and title ~ '[^[:space:]]' and title !~ '[[:cntrl:]]'),
  academic_year int not null check (academic_year between 2020 and 2100),
  term text not null check (term in ('spring','summer','fall')),
  section text not null default '' check (section = '' or section ~ '^[A-Z0-9][A-Z0-9 -]{0,15}$'),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(university_id,code,academic_year,term,section)
);
create index course_spaces_directory_idx on public.course_spaces(university_id,created_at desc,id);

create table public.course_members (
  space_id uuid not null references public.course_spaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(space_id,user_id)
);
create index course_members_user_idx on public.course_members(user_id,space_id);

create table public.course_exams (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.course_spaces(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 100 and title ~ '[^[:space:]]' and title !~ '[[:cntrl:]]'),
  max_score numeric(8,2) not null check (max_score > 0 and max_score <= 10000),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(id,space_id)
);
create unique index course_exams_name_idx on public.course_exams(space_id,lower(trim(title)));
create index course_exams_space_idx on public.course_exams(space_id,created_at,id);

create table public.course_scores (
  space_id uuid not null,
  exam_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score numeric(8,2) not null check (score >= 0 and score <= 10000),
  updated_at timestamptz not null default clock_timestamp(),
  primary key(exam_id,user_id),
  foreign key(exam_id,space_id) references public.course_exams(id,space_id) on delete cascade,
  -- Leaving withdraws the student's shared scores, including on account deletion.
  foreign key(space_id,user_id) references public.course_members(space_id,user_id) on delete cascade
);
create index course_scores_member_idx on public.course_scores(space_id,user_id);

alter table public.course_spaces enable row level security;
alter table public.course_members enable row level security;
alter table public.course_exams enable row level security;
alter table public.course_scores enable row level security;
revoke all on public.course_spaces,public.course_members,public.course_exams,public.course_scores from public,anon,authenticated;
grant select on public.course_spaces,public.course_members,public.course_exams,public.course_scores to authenticated;
grant delete on public.course_members to authenticated;

create function public.is_course_member(target uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.course_members m
    join public.course_spaces s on s.id=m.space_id
    join public.profiles p on p.id=m.user_id and p.university_id=s.university_id
    where m.space_id=target and m.user_id=auth.uid());
$$;
revoke all on function public.is_course_member(uuid) from public,anon;
grant execute on function public.is_course_member(uuid) to authenticated;

create policy "Students can discover course spaces at their university"
  on public.course_spaces for select to authenticated
  using(university_id=(select university_id from public.profiles where id=(select auth.uid())));
create policy "Students can read their own course enrollments"
  on public.course_members for select to authenticated using(user_id=(select auth.uid()));
create policy "Students can leave their own course spaces"
  on public.course_members for delete to authenticated using(user_id=(select auth.uid()));
create policy "Course members can read exams"
  on public.course_exams for select to authenticated using(public.is_course_member(space_id));
create policy "Course members can read voluntarily shared named scores"
  on public.course_scores for select to authenticated using(public.is_course_member(space_id));

create function public.create_course_space(course_code text,course_title text,course_year int,course_term text,course_section text default '')
returns uuid language plpgsql security definer set search_path='' as $$
declare university uuid; space uuid; normalized_code text;
begin
  select university_id into university from public.profiles where id=auth.uid();
  if university is null then raise exception 'Sign in first' using errcode='42501'; end if;
  normalized_code:=regexp_replace(upper(trim(course_code)),'^([A-Z]{2,8})[[:space:]]*([0-9]{2,4}[A-Z]?)$','\1 \2');
  insert into public.course_spaces(university_id,code,title,academic_year,term,section,created_by)
    values(university,normalized_code,trim(course_title),course_year,course_term,upper(trim(coalesce(course_section,''))),auth.uid())
    returning id into space;
  insert into public.course_members(space_id,user_id) values(space,auth.uid());
  return space;
end $$;

create function public.join_course_space(target uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.course_spaces s join public.profiles p on p.university_id=s.university_id
    where s.id=target and p.id=auth.uid() for share of s;
  if not found then raise exception 'Course unavailable for your university' using errcode='42501'; end if;
  insert into public.course_members(space_id,user_id) values(target,auth.uid()) on conflict do nothing;
end $$;

create function public.create_course_exam(target uuid,exam_title text,maximum numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare exam uuid;
begin
  -- Locks also serialize the exam limit; membership locks coordinate with leaving.
  perform 1 from public.course_spaces where id=target for update;
  perform 1 from public.course_members where space_id=target and user_id=auth.uid() for share;
  if not found or not public.is_course_member(target) then raise exception 'Join the course first' using errcode='42501'; end if;
  if maximum is null or maximum<=0 or maximum>10000 or maximum<>round(maximum,2) then
    raise exception 'Use a maximum of up to 10000 with at most two decimals' using errcode='22023';
  end if;
  if (select count(*) from public.course_exams where space_id=target)>=100 then
    raise exception 'This course has reached its exam limit' using errcode='22023';
  end if;
  insert into public.course_exams(space_id,title,max_score,created_by)
    values(target,trim(exam_title),maximum,auth.uid()) returning id into exam;
  return exam;
end $$;

-- Exam names and maxima are immutable, so existing scores cannot be reinterpreted.
-- Only the caller's score is writable. No client-supplied student identity.
create function public.save_course_score(target_space uuid,target_exam uuid,submitted_score numeric,share_confirmed boolean default false)
returns void language plpgsql security definer set search_path='' as $$
declare maximum numeric;
begin
  perform 1 from public.course_members where space_id=target_space and user_id=auth.uid() for share;
  if not found or not public.is_course_member(target_space) then raise exception 'Join the course first' using errcode='42501'; end if;
  select max_score into maximum from public.course_exams where id=target_exam and space_id=target_space;
  if not found then raise exception 'Exam not found in this course' using errcode='22023'; end if;
  if submitted_score is null then
    delete from public.course_scores where exam_id=target_exam and user_id=auth.uid();
    return;
  end if;
  if share_confirmed is not true then raise exception 'Confirm named sharing first' using errcode='22023'; end if;
  if submitted_score<0 or submitted_score>maximum or submitted_score<>round(submitted_score,2) then
    raise exception 'Score outside the exam range' using errcode='22023';
  end if;
  insert into public.course_scores(space_id,exam_id,user_id,score)
    values(target_space,target_exam,auth.uid(),submitted_score)
    on conflict(exam_id,user_id) do update set score=excluded.score,updated_at=clock_timestamp();
end $$;

-- Uses RLS: outsiders get no exams, scores, counts or averages.
create function public.list_course_exams(target uuid)
returns table(id uuid,title text,max_score numeric,shared_count bigint,average_score numeric,my_score numeric)
language sql stable security invoker set search_path='' as $$
  select e.id,e.title,e.max_score,
    (select count(*) from public.course_scores r where r.exam_id=e.id),
    (select round(avg(r.score),2) from public.course_scores r where r.exam_id=e.id),
    (select r.score from public.course_scores r where r.exam_id=e.id and r.user_id=(select auth.uid()))
  from public.course_exams e where e.space_id=target order by e.created_at,e.id limit 100;
$$;
revoke all on function public.create_course_space(text,text,int,text,text),public.join_course_space(uuid),
  public.create_course_exam(uuid,text,numeric),public.save_course_score(uuid,uuid,numeric,boolean),public.list_course_exams(uuid) from public,anon;
grant execute on function public.create_course_space(text,text,int,text,text),public.join_course_space(uuid),
  public.create_course_exam(uuid,text,numeric),public.save_course_score(uuid,uuid,numeric,boolean),public.list_course_exams(uuid) to authenticated;
