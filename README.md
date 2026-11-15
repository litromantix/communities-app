# Bilkent Comms

A community platform for Bilkent University students. Built with Next.js and Supabase.

## Local setup

1. `npm install`
2. Create `.env.local` in this folder:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key>
   ```
3. Set up Supabase (below).
4. `npm run dev` and open http://localhost:3000

## Supabase setup

**Database.** Run each file in `supabase/migrations/` in order: SQL Editor → New query → paste → Run.

**Auth settings** (Authentication in the dashboard):

- *Sign In / Providers → Email*: keep **Confirm email** on. Users get a session only after verifying.
- *URL Configuration*: set **Site URL** to `http://localhost:3000` (later, the Vercel URL), and add `http://localhost:3000/**` to **Redirect URLs**.
- *Emails → Templates → Confirm signup* (editable only after custom SMTP is set up): change the link so verification works on any device (e.g. a phone). Until then the default template works, but only in the browser used to sign up:
  ```html
  <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm your email</a>
  ```
- *Emails → SMTP Settings*: Supabase's built-in email only sends to members of your Supabase organization and is heavily rate-limited. To let real students sign up, connect a custom SMTP provider (e.g. Resend or Brevo).

## Platform admins

Platform admins review community requests at `/admin`. To make someone an admin, run in the SQL Editor:

```sql
update public.profiles set is_platform_admin = true
where id = (select id from auth.users where email = 'name@ug.bilkent.edu.tr');
```

## How sign-up is restricted

Allowed email domains live in the `universities` table (currently only `bilkent.edu.tr`, including subdomains such as `ug.bilkent.edu.tr`). A trigger on `auth.users` rejects any other domain, so the rule holds even if someone calls the Supabase API directly. To add a university, insert a row into that table.

## Community announcements

Run `0004_announcements.sql` once after the previous migrations. On an approved
community page, community admins can publish a title (3–120 characters) and a
message (1–5,000 characters). Members can read the latest 20 announcements, newest
first. Students who haven't joined see an invitation to join instead of the feed.
Platform-admin access alone doesn't grant publishing or reading rights.

To test with your existing account, open a community you created and had approved,
publish a welcome announcement, and refresh to confirm it persists. Pending,
rejected, and suspended communities have no announcement feed.

Run `0005_manage_announcements.sql` once after `0004` to enable editing and deletion.
Any current community admin can edit an announcement's title and message, or delete
it after confirmation. Edits keep the original author and publication date and show
an "edited" label. Members and platform admins without community-admin membership
cannot edit or delete. To test, edit an existing announcement, refresh to confirm
it persists, cancel a deletion to check it is retained, then confirm deletion.

Run the server-action checks with `node --test tests/announcements.test.mjs`.
Database permissions and the member-only reading flow still need testing against
Supabase after the migration is applied.


## Community events

Run `0006_events.sql` once after `0005`. Community admins can create and edit
future events, or cancel them after confirmation. Events have a title,
description, location, and a start date/time. All dates are entered and displayed
in Istanbul time, regardless of the browser or server timezone.

Members (including community admins) can RSVP and remove their own RSVP. Leaving
a community automatically removes its RSVPs. Cancelled events stay visible until
their scheduled start time, but cannot be edited, reopened, or receive new RSVPs.
The community page shows the next 20 events; past events are not shown.

To test with your admin account: create a future event, RSVP, remove your RSVP,
edit the event, refresh to confirm persistence, then cancel it. Test ordinary
member and non-member permissions with a second account before launch.

Run `node --test tests/*.test.mjs` for announcement and event server-action tests.
Live database/RLS and signed-in browser checks require applying the migration.
