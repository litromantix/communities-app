-- Universities, user profiles, and university-email enforcement at signup.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

-- Universities -----------------------------------------------------------
-- A user may register only with an email on a university's domain
-- (or any subdomain of it, e.g. ug.bilkent.edu.tr).
create table public.universities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email_domain text not null unique,
  created_at timestamptz not null default now()
);

insert into public.universities (name, email_domain)
values ('Bilkent University', 'bilkent.edu.tr');

alter table public.universities enable row level security;

create policy "Universities are readable by everyone"
  on public.universities for select
  using (true);

-- Returns the university an email belongs to, or null.
create or replace function public.university_for_email(email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id
  from public.universities u
  where lower(split_part(email, '@', 2)) = u.email_domain
     or lower(split_part(email, '@', 2)) like '%.' || u.email_domain
  limit 1;
$$;

-- Profiles ---------------------------------------------------------------
-- Public profile data. Everything in this table is visible to signed-in users,
-- so keep private data elsewhere.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  university_id uuid not null references public.universities (id),
  full_name text not null check (char_length(full_name) between 1 and 100),
  department text check (char_length(department) <= 100),
  bio text check (char_length(bio) <= 500),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are readable by signed-in users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- university_id is assigned from the email and must not be user-editable.
revoke update on public.profiles from authenticated;
grant update (full_name, department, bio, avatar_url) on public.profiles to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Signup -----------------------------------------------------------------
-- Rejects emails that don't belong to a supported university, and creates
-- the profile. This runs inside Supabase Auth, so it can't be bypassed by
-- calling the auth API directly.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uni_id uuid;
begin
  uni_id := public.university_for_email(new.email);
  if uni_id is null then
    raise exception 'Email domain is not from a supported university';
  end if;

  insert into public.profiles (id, university_id, full_name)
  values (
    new.id,
    uni_id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
