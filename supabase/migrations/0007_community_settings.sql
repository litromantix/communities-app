-- Run once after 0006. Only community admins can edit approved communities.
-- Scope writes to editable details: approval, ownership, counts, university,
-- review information, and timestamps remain controlled by the database.
revoke update on public.communities from anon, authenticated;
grant update (name, description, category, tags, icon, color)
  on public.communities to authenticated;

create policy "Community admins can update approved community details"
  on public.communities for update
  to authenticated
  using (
    status = 'approved'
    and exists (
      select 1 from public.community_members m
      where m.community_id = communities.id
        and m.user_id = (select auth.uid()) and m.role = 'admin'
    )
  )
  with check (
    status = 'approved'
    and exists (
      select 1 from public.community_members m
      where m.community_id = communities.id
        and m.user_id = (select auth.uid()) and m.role = 'admin'
    )
    and char_length(trim(name)) between 3 and 60
    and char_length(trim(description)) between 10 and 1000
    and char_length(trim(icon)) between 1 and 16
    and color in ('indigo', 'emerald', 'rose', 'amber', 'violet', 'slate')
    and not exists (
      select 1 from unnest(tags) tag
      where tag is null or char_length(trim(tag)) = 0 or char_length(tag) > 24
    )
  );
