-- Community announcements. Run once after 0001, 0002, and 0003.
-- Only members can read; only community admins can publish.
create table public.community_announcements (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  author_id uuid not null references public.profiles (id),
  title text not null check (
    char_length(title) <= 120 and char_length(trim(title)) >= 3
    and title ~ '[^[:space:]]'
  ),
  body text not null check (
    char_length(body) between 1 and 5000 and body ~ '[^[:space:]]'
  ),
  created_at timestamptz not null default now()
);

create index community_announcements_feed_idx
  on public.community_announcements (community_id, created_at desc, id desc);

alter table public.community_announcements enable row level security;

-- Clients cannot supply IDs or timestamps, or edit/delete published posts.
revoke all on public.community_announcements from anon, authenticated;
grant select on public.community_announcements to authenticated;
grant insert (community_id, author_id, title, body)
  on public.community_announcements to authenticated;

create policy "Members can read announcements in approved communities"
  on public.community_announcements for select
  to authenticated
  using (
    exists (
      select 1 from public.communities c
      where c.id = community_announcements.community_id and c.status = 'approved'
    )
    and exists (
      select 1 from public.community_members m
      where m.community_id = community_announcements.community_id
        and m.user_id = (select auth.uid())
    )
  );

create policy "Community admins can publish announcements as themselves"
  on public.community_announcements for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.communities c
      where c.id = community_announcements.community_id and c.status = 'approved'
    )
    and exists (
      select 1 from public.community_members m
      where m.community_id = community_announcements.community_id
        and m.user_id = (select auth.uid())
        and m.role = 'admin'
    )
  );
