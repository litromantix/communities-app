# Bilkent Comms

A community platform for Bilkent University students. Built with Next.js and Supabase.

## Light and dark themes

Use the sun/moon button in the header to switch themes. The app follows the device
setting until a choice is saved in this browser, then keeps that choice across
pages and visits. Changes sync between tabs; storage failures still allow an
in-page switch. The preference is local, not attached to a student account.

A static head script applies the theme before hydration to prevent a bright
flash. Tailwind dark variants style page surfaces, forms, dialogs, and status
messages. Offline and standalone error pages share the same preference and
palette. The service-worker cache version was bumped for the updated offline
page; installed users can accept **Update app** when offered. No environment
variables or SQL migration are needed.

## Course exam-score sharing

Run `0015_course_scores.sql` once after `0014`. The **Courses** navigation item
opens student-created spaces grouped by course code, semester/year, and optional
section. Students at the same university can join, add exams with a fixed maximum,
and voluntarily share, edit, or remove their own numeric exam scores. Shared
scores show the student's profile name to everyone who joins that course space.
Enrollment and scores are self-reported, not verified university records.

Joining does not require sharing a score. Leaving removes the student's scores.
Courses are separate from communities: there is no course-admin role, approval
queue, automatic community enrollment, grade notification, or letter-grade/GPA
feature. See [course setup and testing](docs/course-scores.md).

## Validation and launch status

Run `npm test`, `npm run lint`, and `npm run build` before pushing changes.
For browser checks, run `npx playwright install chromium` once, then
`npm run test:browser` after building. To use an installed Chrome instead,
set `PLAYWRIGHT_CHANNEL=chrome` in your shell before running the browser tests.
Browser checks use a local production server on port 3210 and isolated profiles;
they do not send emails or sign in to real accounts.

See [launch readiness](docs/launch-readiness.md) for the latest review and remaining checks.

## Community information and support

`/rules`, `/privacy`, and `/support` are public and linked from the footer.
Signup also links to the rules and privacy information. These pages describe
the current access and moderation rules; update them when those rules change.

Set `SUPPORT_EMAIL` in `.env.local` and in Vercel to a monitored inbox you are
comfortable displaying publicly. Redeploy after changing the Vercel setting.
The support page opens the user's email app with a topic-specific subject;
there is no report inbox in the app or automatic account deletion. Without a
valid address, the page clearly says email support is not yet available.
Check the contact links and handle privacy/deletion requests manually before
inviting students.

Run `0011_email_change_guard.sql` once after `0010` on existing databases.
It prevents Auth email changes from moving an account outside its original
university domains; Bilkent addresses and subdomains remain supported.

## Installable app (PWA)

Open `/install` or choose **Install app** in the footer. Chrome/Edge can offer a
browser install prompt; iPhone/iPad users can use Safari's Share menu and **Add to
Home Screen**. The app has its own icon and standalone window. It uses the existing
account and permissions; the browser may ask you to sign in again after installation.

The service worker registers only in production builds on HTTPS (or localhost).
Run `npm run build` then `npm run start` to test locally. `npm run dev` does not
register a service worker. The manifest, worker, icons, and offline HTML are
available before sign-in and bypass the authentication proxy.

Only static icons and `/offline.html` are cached. App HTML, RSC responses, account
data, events, notes, and mutations are never stored by the worker. Offline full-page
navigation shows a generic fallback; auth/recovery routes remain network-only.
Client-side navigation and account actions still require a connection. There is
no offline action queue. Phone push is optional and requires the setup below and
an explicit opt-in on each device.

Worker updates wait until the user chooses **Update app**, or until all tabs using
the previous worker close. No automatic reload interrupts a form. Bump the cache
version in `public/sw.js` whenever its precached icons or offline HTML change.
Retain the worker's no-store response header so browsers can check for updates.

`tests/browser/pwa.spec.ts` covers public manifest/assets, install UI, cache contents,
offline recovery, and login after reconnection. Test actual home-screen installation,
app launch, login/email recovery, sharing, and keyboard layout on a real iPhone and
Android device after deployment. No database migration is needed for PWA support.

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` in this folder and fill in your Supabase settings. If `.env.local` already exists, keep its keys and add any missing settings:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key>
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```
3. Set up Supabase (below).
4. `npm run dev` and open http://localhost:3000

## Persistent sign-in

Public categories are cached for one hour, and the homepage's approved community
lists for one minute. These shared reads use an anonymous Supabase client with no
session cookies; project URL and public key are part of the cache identity.
Approval, settings, membership, governance, and moderation actions immediately
expire the public directory tag after successful writes. SQL Editor or scheduled
changes become visible in these lists after time-based revalidation. Personalized
roles, profiles, feeds, notifications, and course scores are not shared caches.

The homepage hero and search render independently of its community lists.
Community events, announcements, and the member list each stream inside their
own loading boundary, so a slower section does not hold up the whole page.
Course-directory membership and course reads run concurrently for All courses;
My courses waits for membership IDs before applying its filter. Navigation into
communities and courses also has a prefetched loading state.

Supabase owns authentication sessions; the app does not save passwords or create
a second session system. Browser, server, and proxy clients share persistent
cookie settings (400-day browser retention, matching the SSR SDK default; Secure
on the configured HTTPS site). The access token remains short-lived: refresh
tokens renew it through the SDK. Cookie retention does not override Auth session
revocation or provider time limits.

Signed-in pages start the browser auth client so it can refresh tokens while
visible and check the session when returning to a tab or regaining connectivity.
Token refresh for the same user does not reload an open form. Server requests
still verify claims, and the proxy writes refreshed cookies back to the browser.
A temporary Auth server failure returns a private 503 retry page rather than
redirecting to login as if the user had signed out. Actual invalid sessions
still require authentication. **Log out** uses local scope so it does not end
separate sessions on other devices.

The intended behavior is to stay signed in after **at least 10 days away**, on
the same browser or installed app, while the session is still valid. Regression
tests use the real SSR SDK with cookies stored 11 days earlier and an expired
access token; a mocked Auth server rotates the refresh token without another
password entry. They also verify that a revoked refresh token cannot restore
access. These tests do not establish the live project's hosted configuration.

In the **Frankfurt** project's **Authentication → Sessions** settings (where
available), leave **Inactivity timeout** and **Time-box user sessions** disabled
for unlimited duration, or set each to at least **240 hours / 864000 seconds**.
Keep **Single session per user** disabled so signing in on another device does
not end the first session. Supabase Free uses unlimited sessions by default;
these configurable limits require Pro or above. Hosted settings cannot be
overridden by cookie duration. Keep refresh-token rotation enabled and the
normal one-hour access-token expiry; do not set JWT expiry to ten days.
Use the same production domain consistently. Safari and the installed iPhone app
can have separate storage and may each require an initial login. Clearing browser
data or using private browsing also affects persistence. No migration is needed.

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

## In-app notifications

Run `0013_notifications.sql` once after `0012_event_participant_notes.sql`.
Signed-in users have a notification bell and `/notifications` inbox. The bell
checks in the background on load, every minute while visible, on focus, and after
read/unread actions. It adds no notification query to the initial server-rendered navbar.
Open a notification to mark it read and navigate to its source, mark individual
items read/unread, or mark all accessible unread notifications read. Older pages
use a timestamp/ID cursor, with 30 notifications per page.

Database triggers create alerts for new announcements/events, event edits or
cancellations for attendees, private participant notes for community admins,
organizer replies for the participant, community requests for platform admins,
review decisions for creators, and admin-removal cases entering platform review.
They notify current recipients at the time of the change, exclude authors from
their own member updates, and do not backfill older activity. Existing pending-work
badges stay separate from unread counts; reading a request does not resolve it.

RLS checks current source access as well as ownership, so leaving, suspension,
role changes, and source deletion cannot leave private alerts readable. Alerts
contain references rather than note bodies. Only read status is client-editable.
The inbox does not need browser permission. Optional phone push uses the same
notification records and is off until a user enables their device.

### Phone push notifications

Apply `0014_web_push.sql` after `0013`. Follow [phone notification setup](docs/push-notifications.md)
to configure Vercel keys, a Supabase INSERT webhook, and the background retry job.
`npm run push:setup` generates the VAPID pair and delivery secret into ignored
`.env.local` without printing them. Keep the private key, delivery secret, and
Supabase server key out of Git and out of `NEXT_PUBLIC_` variables.

Users enable/disable this device from Notifications. iPhone/iPad users must open
the installed Home Screen app. Previews are generic; private text stays in the
protected inbox. Delivery rechecks current access and Auth session validity,
expires unread jobs after 24 hours, removes expired endpoints, and retries
temporary failures. This implementation needs a real-device delivery test after
the hosted configuration is complete; automated tests never send live pushes.

## Platform admins

Platform admins review community requests at `/admin`.

The admin navigation shows a numbered badge on every page, including Home, for
pending community requests and admin-removal reviews. It checks on load, every
minute while visible, and when returning to the tab. Opening the review page does
not clear pending work; approving/rejecting a request or resolving a case updates
the count. The badge links to `/admin`; an amber warning means the count could
not be fully checked. Only platform admins receive these counts.

To make someone an admin, run in the SQL Editor:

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

Run `0012_event_participant_notes.sql` once after `0011` to add optional private
notes on events. Members can use **Add a note to the organizer** to ask a question
or share preferences before or after marking themselves as going. A note does
not change attendance or automatically approve guest access, food requests, or
GE250 credit. Only the author and current community admins can read it.

Admins can open **Participant notes** and reply privately. Students can open
**Your note & reply** to read the answer, update their note, or remove it. Editing
the message clears the previous reply so it cannot appear to approve a different
request. Notes/replies support up to 1,000 characters; leaving the community removes
the note. Replies are in-app and appear when the page is refreshed; no email is sent.
The earlier admin-questionnaire change was reverted; do not run its removed SQL file.

Members can open **Share event** to choose WhatsApp, copy an event-specific link,
or open their device's share options where supported. Sharing includes the title,
Istanbul date/time, location, and link, including a cancelled label when relevant.
Recipients must still sign in and join the community to view its events. Shared
links keep their event destination through login and scroll to the card when it
is present in the upcoming feed. Past events and events beyond the next 20 are
not displayed in that feed. No messages are sent automatically.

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


## Community settings

Run `0007_community_settings.sql` once after `0006`. Current community admins see
**Community settings** on their approved community page. They can edit its name,
description, category, up to five tags (24 characters each), icon, and colour.
Changes appear immediately on the community page, in Explore, and on profiles.
The form keeps your input when a save fails and previews the community identity.

Only admins of approved communities can access the settings page and save changes.
Platform-admin status or having created a community does not independently grant
editing access. Database column grants protect status, owner, university, review
fields, timestamps, and member counts. Existing database triggers still manage
counts and timestamps. Pending/rejected/suspended communities cannot be edited.

To test: open an approved community you administer, change its description and
appearance, save, then refresh the community page and Explore. A conflicting name
should show an error and keep your input. Member/non-member and direct API access
rules still need testing against Supabase before launch.


## Admin ownership transfer

Run `0008_admin_transfer.sql` once after `0007`. Open **Community settings** and
use **Transfer admin role** to choose an existing regular member. Review the
recipient, check the acknowledgement, then confirm. The database atomically
promotes the recipient and demotes the current admin. The former admin returns
to the community page as a member and can leave using the existing Leave button.
The creator record, membership dates, and member count remain unchanged.

Transfers require a signed-in current community admin, an approved community,
and an existing regular member as recipient. The recipient is rechecked under
row locks. No direct role updates or removal of other members are granted.
Platform-admin status alone does not permit a transfer. Unilateral member
removal is intentionally excluded; community voting rules remain future work.

Run `node --test tests/*.test.mjs` for the server-action tests. Optional database
regressions are in `supabase/tests/admin_transfer.sql`; run them as postgres in a
TEST Supabase project after applying the migrations. They use temporary fixtures
inside a rolled-back transaction. Database regressions and concurrent-session
checks have not been run by the local test suite.

Full handover testing requires another existing member: confirm transfer,
verify the new admin sees admin controls, verify the former admin loses those
controls and can leave, and confirm ordinary members cannot transfer or remove
other members. Until a second member joins, the settings page shows why the
handover controls are unavailable.


## Community removal votes and admin review

Run `0009_removal_votes.sql` once after `0008`. Current members see **Community
votes** on the community page. Any member can propose removal of another member
with a reason (20-1,000 characters), including a community admin. The affected
member can publish a response but cannot vote on their own case.

Rules implemented:

- Voting lasts 72 hours. More than half of ALL eligible voters must support
  removal; non-participation does not lower the threshold. At least two eligible
  voters (three total community members) are required to open a proposal.
- Eligibility and the denominator are snapshotted at creation. New members and
  members who leave/rejoin cannot cast ballots in that proposal. Existing ballots
  remain in the fixed electorate. Voters can change their choice until closure.
- Individual ballots are private, including from community and platform admins
  using the app. Only the caller's own choice is returned. Totals appear after
  the deadline. No client has direct access to ballot or electorate tables.
- One active proposal per affected member per community. A rejected proposal or
  a platform decision to keep someone starts a seven-day proposal cooldown.
- A regular-member majority removes membership and its RSVPs. Removed members
  cannot rejoin that community for seven days.
- A target who was an admin when proposed OR is an admin at execution is NEVER
  removed automatically. A request appears under **Platform moderation** and a
  badge appears in the platform admin navigation. This is an in-app notification,
  with counts checked every minute while the tab is visible and when returning to
  the tab; no email or external message is sent.
- Platform admins can keep the member or remove them with a public review note.
  Removing a current admin requires selecting an existing regular member as
  replacement in the same transaction. Community admins cannot override votes.
- Old proposals cannot remove a different membership after the target leaves and
  rejoins. Suspended communities cannot execute removals until restored.

If `pg_cron` is already enabled, the migration schedules finalization every five
minutes. Otherwise members can select **Finalize vote** after the deadline, and
platform admins can review qualifying expired admin votes directly. To enable
background processing later, enable Supabase Cron, then run once:

```sql
select cron.schedule('finalize-community-removal-votes', '*/5 * * * *',
  'select public.finalize_due_removal_votes();');
```

See [Supabase Cron setup](https://supabase.com/docs/guides/cron/quickstart).
Do not rerun the migration to enable Cron. Platform review is always a manual
human decision, even when vote finalization runs in the background.

`node --test tests/*.test.mjs` includes real isolated PostgreSQL tests using
PGlite. They apply all migrations to a simulated Supabase Auth environment and
exercise privacy, eligibility, majority outcomes, admin review, role replacement,
leave/rejoin safety, and RPC access controls. They do not contact the live project.
Live Supabase, concurrent-session races, the installed Cron extension, and
multi-account browser behavior still need verification before launch.


## Password reset and verification recovery

No database migration is needed for these flows. Login now links to
`/forgot-password` and `/resend-verification`. Recovery links lead to
`/reset-password`, which validates the user's session with Supabase Auth before
allowing a password update. Signed-in users can also use that page to change
their password. Successful changes return to Profile with a confirmation; the
current session stays signed in. Log out to test signing in with the new password.

Configure the email destinations before testing:

1. Set `NEXT_PUBLIC_SITE_URL` in `.env.local` to `http://localhost:3000`. In
   production hosting it is required and must be your HTTPS site origin. Local
   `npm run start` also supports an explicitly configured HTTP loopback URL.
   Restart the app after changing it (`npm run dev`, or rebuild before using
   `npm run start`). Without an explicit value, development accepts only the
   localhost/loopback request origin; production never trusts an incoming Origin.
2. In Supabase Auth URL Configuration, use the matching **Site URL** and allow
   the callback URLs `/auth/confirm` and `/auth/confirm?type=recovery`. The existing
   `http://localhost:3000/**` redirect rule covers local development. Configure
   the corresponding production callback URLs when deploying.
3. Keep the existing Confirm signup template documented above. For reliable
   cross-device password recovery, set the **Reset Password** email template to:

   ```html
   <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">Reset password</a>
   ```

   Default PKCE email links are also supported, but must be opened in the browser
   that requested the email. The token-hash template supports another browser or
   device. These flows require working SMTP and the provider's auth rate limits
   still apply. The UI adds a one-minute cooldown after a successful request;
   Supabase enforces the actual sending limits.

Email request results do not reveal whether an account exists or is already
verified. Expired/used links lead to the appropriate email-request page. The
callback accepts only signup/email/recovery OTP types, strips token-bearing
parameters from its redirect, prevents external next-page redirects, and sends
no-store/no-referrer headers. Passwords are never included in returned form state.

Manual checks with your existing account:

- Request a reset email, open its latest link, submit matching new passwords,
  then log out and log back in with the new password.
- Reuse an expired/consumed link and confirm you can request another email.
- Try weak/mismatched passwords and an expired session; no update should occur.
- Request verification for an unverified account; a verified account gets the
  same neutral request acknowledgement. An unverified flow needs an unverified
  test account to verify fully.

Run `node --test tests/*.test.mjs` for automated validation. Auth APIs and emails
are mocked in recovery tests; live SMTP delivery, Supabase template settings,
actual link consumption, and multi-device behavior still require manual checks.
See [Supabase password recovery](https://supabase.com/docs/guides/auth/passwords)
for the underlying Auth flow.


## Suspending and restoring communities

Run `0010_community_moderation.sql` once after `0009`. Platform admins have a
**Manage communities** section at `/admin`, with name/status filters and pages
of 20 communities. Open **Suspend community** or **Restore community**, provide
a reason of 10-1,000 characters, and check the confirmation before submitting.

Suspension hides the community from the homepage, Explore, and search. Joining,
community settings, announcements, events, voting, and admin transfers require an
approved community and are unavailable while suspended. Existing memberships,
roles, announcements, events, approval metadata, and voting history are preserved.
Regular members can still leave. Their memberships and RSVPs are removed normally.
Community admins retain their role; suspension does not remove individual members.

Existing members still see the suspended community in **Your communities** with a
status label, and can open its notice and reason. Restoring makes the community
visible and usable again. It does not reschedule events or extend vote deadlines;
expired votes can be finalized after restoration. The latest suspension notice is
cleared when restored, while the platform-only moderation history is retained.

**View moderation history** opens the last 50 suspension/restoration actions,
including the platform admin, reason, and timestamp. Clients cannot insert/edit
that audit history or spoof suspension fields on new community requests. Pending
or rejected requests cannot be restored to bypass the approval workflow. Repeated
or stale actions fail without creating duplicate history entries.

Test with your existing platform account: suspend your approved community, check
that it disappears from discovery but remains marked as suspended in your profile,
open its notice, then restore it and confirm discovery and its original content
return. Check **View moderation history** for both actions. No additional student
account is needed for this basic test.

`node --test tests/*.test.mjs` includes isolated PostgreSQL moderation tests for
platform-only access, hidden discovery, member visibility, paused activity,
leave/restore behavior, content preservation, immutable history, and protected
request fields. Live Supabase and browser behavior still need verification.
