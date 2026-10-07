-- Communities, categories, memberships, and platform-admin approval.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

-- Platform admins --------------------------------------------------------
-- Platform admins moderate the whole platform (unrelated to community admins).
-- Grant with: update public.profiles set is_platform_admin = true where id = '<user id>';
-- Users can't set this themselves: 0001 only grants update on specific columns.
alter table public.profiles
  add column is_platform_admin boolean not null default false;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select is_platform_admin from public.profiles where id = auth.uid()),
    false
  );
$$;

-- Categories -------------------------------------------------------------
create table public.categories (
  slug text primary key,
  name text not null,
  emoji text not null,
  sort_order int not null default 0
);

insert into public.categories (slug, name, emoji, sort_order) values
  ('interests', 'Interests', '🎨', 1),
  ('sports', 'Sports & Activities', '⚽', 2),
  ('academic', 'Academic', '📚', 3),
  ('clubs', 'Clubs & Societies', '🏛️', 4),
  ('exchange', 'Exchange & Erasmus', '🌍', 5),
  ('gaming', 'Gaming', '🎮', 6),
  ('other', 'Other', '✨', 99);

alter table public.categories enable row level security;

create policy "Categories are readable by everyone"
  on public.categories for select
  using (true);

-- Communities ------------------------------------------------------------
create type public.community_status as enum ('pending', 'approved', 'rejected', 'suspended');

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id),
  name text not null check (char_length(name) between 3 and 60),
  description text not null check (char_length(description) between 10 and 1000),
  category text not null references public.categories (slug),
  tags text[] not null default '{}' check (cardinality(tags) <= 5),
  -- Visual identity until image uploads exist: an emoji and a colour key.
  icon text not null default '✨' check (char_length(icon) <= 16),
  color text not null default 'indigo',
  status public.community_status not null default 'pending',
  created_by uuid not null references public.profiles (id),
  member_count int not null default 0,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Names are unique (case-insensitive) among communities that aren't rejected.
create unique index communities_name_unique
  on public.communities (university_id, lower(name))
  where status <> 'rejected';

create index communities_status_idx on public.communities (status, member_count desc);
create index communities_tags_idx on public.communities using gin (tags);

create trigger communities_set_updated_at
  before update on public.communities
  for each row execute function public.set_updated_at();

alter table public.communities enable row level security;

-- Approved communities are public so the landing page can list them.
create policy "Approved communities are readable by everyone"
  on public.communities for select
  using (status = 'approved');

create policy "Creators can see their own requests"
  on public.communities for select
  to authenticated
  using (created_by = (select auth.uid()));

create policy "Platform admins can see all communities"
  on public.communities for select
  to authenticated
  using ((select public.is_platform_admin()));

-- Users can only submit new requests as themselves, at their own university.
-- Status, member_count and review fields are filled by defaults / the
-- review function, not by the client.
create policy "Users can request a community"
  on public.communities for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and status = 'pending'
    and member_count = 0
    and reviewed_by is null
    and university_id = (select university_id from public.profiles where id = (select auth.uid()))
  );

-- Memberships ------------------------------------------------------------
create type public.community_role as enum ('admin', 'member');

create table public.community_members (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.community_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create index community_members_user_idx on public.community_members (user_id);

alter table public.community_members enable row level security;

create policy "Memberships are readable by signed-in users"
  on public.community_members for select
  to authenticated
  using (true);

-- Keeps communities.member_count in sync.
create or replace function public.sync_member_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.communities set member_count = member_count + 1 where id = new.community_id;
  elsif tg_op = 'DELETE' then
    update public.communities set member_count = member_count - 1 where id = old.community_id;
  end if;
  return null;
end;
$$;

create trigger community_members_count
  after insert or delete on public.community_members
  for each row execute function public.sync_member_count();

-- Review -----------------------------------------------------------------
-- The approval workflow lives in this one function so it's easy to change.
-- Approving makes the creator the community admin.
create or replace function public.review_community(
  community_id uuid,
  approve boolean,
  reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  creator uuid;
begin
  if not public.is_platform_admin() then
    raise exception 'Only platform admins can review communities';
  end if;

  update public.communities c
  set status = case when approve then 'approved' else 'rejected' end::public.community_status,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      rejection_reason = case when approve then null else nullif(trim(reason), '') end
  where c.id = review_community.community_id
    and c.status = 'pending'
  returning c.created_by into creator;

  if creator is null then
    raise exception 'Community not found or already reviewed';
  end if;

  if approve then
    insert into public.community_members (community_id, user_id, role)
    values (review_community.community_id, creator, 'admin')
    on conflict do nothing;
  end if;
end;
$$;

-- Search -----------------------------------------------------------------
-- Approved communities matching a query (name, description, or tag) and an
-- optional category. Empty query returns everything, most members first.
create or replace function public.search_communities(
  query text default '',
  category_slug text default null
)
returns setof public.communities
language sql
stable
set search_path = ''
as $$
  select c.*
  from public.communities c
  where c.status = 'approved'
    and (category_slug is null or c.category = category_slug)
    and (
      coalesce(trim(query), '') = ''
      or c.name ilike '%' || trim(query) || '%'
      or c.description ilike '%' || trim(query) || '%'
      or exists (
        select 1 from unnest(c.tags) t where t ilike '%' || trim(query) || '%'
      )
    )
  order by c.member_count desc, c.created_at desc
  limit 60;
$$;
