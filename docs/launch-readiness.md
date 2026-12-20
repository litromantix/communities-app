# Launch readiness

Latest launch review: 20 December 2026.

## Final small-beta review (20 December 2026)

Result: no blocking issue found in the checks performed. Suitable for a small
student beta, with the authenticated workflows below exercised by testers.

- The owner reports successful email verification and notification delivery
  tests after the Frankfurt migration. These are owner-run checks, not automated
  email or physical-device tests.
- **200 source/database tests passed**, along with ESLint and the production
  build. The production dependency audit reported **zero known vulnerabilities**.
- Production browser checks covered all **68 desktop/mobile scenarios**. The
  initial run passed 67 and timed out opening `/install` in the desktop offline
  test, before reaching its offline assertions. That scenario passed unchanged
  in an isolated production rerun; no application change was made to hide it.
- Public pages returned HTTP 200 from Frankfurt. Deployed browser configuration
  matches the local Frankfurt Supabase project. Email signup is enabled and
  email confirmation is required.
- Anonymous queries returned no rows from all 18 checked private application
  tables. No configured current/previous server-secret values appeared in the
  four HTML pages and their 12 initial JavaScript assets inspected. These checks
  are limited in scope and do not constitute a complete security audit.
- Public email callback routes stayed on the production origin, rejected missing
  tokens, and returned `no-store` and `no-referrer` headers. Support contact links
  were configured; PWA installation, offline fallback, themes, and login gates
  were covered by the browser checks.
- The first sampled homepage response took about four seconds; three repeat
  requests completed in approximately 135–499 ms, with the hero available in
  125–480 ms. These are anonymous spot checks, not a load test or a promise of
  signed-in phone performance.

Beta testers should exercise joining/leaving, announcements, event attendance,
organizer notes/replies, and voluntary named scores using their own accounts.
Live role-specific mutations, hosted session limits, Cron/Vault settings, and
Sydney job shutdown were not independently inspected in this review. Their
implementation is covered by isolated tests; the read-only SQL checklist remains
available at `supabase/checks/launch.sql` for dashboard configuration checks.

No accounts, valid verification/recovery messages, posts, or push deliveries were
created by the automated live checks.

## Production review after the Frankfurt migration (18 December 2026)

Checked `https://communities-app-omega.vercel.app` without signing in:

- All **68 desktop/mobile browser checks passed on production**, including public
  pages, authentication redirects, keyboard navigation, narrow phone layouts,
  light/dark themes, PWA resources, service-worker activation and offline recovery.
- All **200 source/database tests passed**. ESLint and the production build passed.
  The production dependency audit reported **zero known vulnerabilities**.
- Live responses identify Frankfurt (`fra1`). The Supabase URL found in the
  deployed browser assets matches the locally configured Frankfurt project.
- Public Auth settings enable email signup, allow registration, and require
  email confirmation. These settings do not establish SMTP delivery or templates.
- Anonymous reads against 18 profile, membership, feed, attendance, private-note,
  notification, push, course, ballot, and moderation tables returned no rows.
  Requests used the public key; this does not substitute for signed-in role tests.
- Support email links are configured, and rules/privacy/install pages are usable
  before sign-in. No configured current or previous server-secret values were
  found in the three inspected HTML pages and their 11 initial JavaScript assets.
  This is a limited asset scan, not a complete security audit.
- One anonymous homepage request completed in about 405 ms from this machine.
  This is a spot check, not a signed-in or mobile performance benchmark.

The owner confirmed on 18 December that post-migration signup email and
closed-app phone notification delivery have not yet been tested.

Before inviting students broadly, verify these live behaviors after migration:

1. A fresh Bilkent account outside the Supabase project team receives its signup
   confirmation, follows the link, and can join a community. Also test password
   reset delivery and the final password-change screen.
2. A signed-in recipient receives a new announcement in the inbox and a phone
   alert while the installed app is closed. Pre-migration phone tests do not
   verify the new project's webhook, Vault secrets, or scheduled jobs.
3. Confirm the Frankfurt webhook and two background jobs are enabled, and the
   Sydney webhook/jobs are disabled. `supabase/checks/launch.sql` provides
   read-only SQL checks for the new project; it is not a migration.

No valid signup/recovery emails, accounts, posts, votes, or push deliveries were
created by this automated production review. Authenticated browser workflows and
physical-phone delivery remain manual checks; their SQL permissions and server
logic are covered by the isolated automated tests.

## Production check before the LinkedIn pilot

Checked `https://communities-app-omega.vercel.app` directly:

- All 48 desktop/mobile browser checks passed on the deployed website. Coverage
  includes public pages, 320-pixel layouts, keyboard navigation, protected-page
  redirects, delayed navigation, install resources, worker activation, offline
  recovery, and rejection of unauthorized push delivery requests.
- All 166 Node/database tests passed; ESLint passed; the production dependency
  audit reported no known vulnerabilities at review time.
- Anonymous requests to profiles and memberships returned no rows. Announcement,
  event, attendance, participant-note, notification, device, and delivery tables
  denied anonymous reads. These checks used only the public anonymous key.
- The deployed browser configuration matches the Supabase project inspected.
  Email signup is enabled, signup is not disabled, and email confirmation is
  required. Public Auth settings do not establish SMTP configuration or actual
  email delivery.
- Production support email links are configured and do not use the test contact.
  Rules, privacy information, and installation instructions are reachable before
  sign-in.
- Locally configured server-secret values were absent from the public home-page
  HTML and its ten initial JavaScript assets. This is a scoped asset check, not
  a complete security audit.
- The owner reported successful real-device push delivery and better navigation
  after moving Vercel functions to match the Supabase Sydney region. This was
  user verification, not an automated signed-in phone test.

The initial deployed navigation test assumed a one-second preload and failed
intermittently. It now waits for the actual public home-page preload and checks
navigation while its response is held; the complete live suite passed afterward.

Before posting broadly, have one student outside the Supabase project team sign
up with a fresh Bilkent address, receive the confirmation email, follow the link,
and join a community. Browser checks did not create accounts, send emails, or
exercise signed-in production mutations. The earlier multi-account checks below
remain the manual checklist for admin handover, voting, and moderation.

To repeat anonymous checks against a deployment in PowerShell:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'chrome'
$env:PLAYWRIGHT_BASE_URL = 'https://communities-app-omega.vercel.app'
npm run test:browser
```

Remove `PLAYWRIGHT_BASE_URL` from the terminal environment to return to local
production-build testing. Deployed checks use a temporary browser profile and
do not enroll devices or submit valid signup/recovery forms.

## Earlier implementation review (26 November 2026)

The app has community discovery, university email authentication, memberships,
announcements, events and RSVPs, community settings, admin transfer, member
removal proposals, platform review, and community suspension/restoration.
The user has verified the deployed password recovery flow.

## Changes from this review

- Updated Next.js and compatible dependencies to resolve the known vulnerabilities
  reported by npm audit at review time.
- Added migration `0011_email_change_guard.sql`: changing an Auth email must keep
  it within the account's assigned university. Signup enforcement remains in place.
- Database and account read failures now surface as failures instead of empty
  results, missing memberships, or signed-out sessions.
- Added page and root-layout recovery screens and a useful missing-page screen.
- Profile saves check that a row was updated and keep typed values on failure.
- Community approval validates the decision, disables repeated submissions while
  pending, and displays a safe message when a request is stale or denied.
- Joining/leaving also refreshes discovery lists and their membership counts.
- Fixed damaged punctuation in the event controls.

## Automated verification

- Node tests exercise server actions, authentication redirects, email callbacks,
  failure handling, and form validation.
- Isolated PostgreSQL tests apply all migrations and exercise voting,
  moderation, permissions, and the email-change restriction.
- Production build and ESLint validate the application.
- Playwright runs the public pages in desktop and mobile Chrome, checks missing
  pages, authentication redirects, keyboard navigation, invalid-email validation,
  and horizontal overflow including 320-pixel phones. Browser tests use the local
  production build and anonymous requests against the configured Supabase project.

These checks do not replace signed-in browser testing on the deployed site or
confirm that every migration has been applied to the hosted database.

## Before inviting students

1. Apply `0011_email_change_guard.sql` once in Supabase SQL Editor after `0010`.
   Keep all migration files in the repository; do not rerun applied migrations.
2. Confirm Vercel's production `NEXT_PUBLIC_SITE_URL` and Supabase's Site URL point
   to `https://communities-app-omega.vercel.app`. Keep the required auth callback
   redirects configured. Redeploy after changing build-time environment values.
3. Confirm custom SMTP is configured and test signup verification with a student
   who is not a member of the Supabase organization. Password recovery for the
   existing account alone does not establish signup delivery for new students.
4. With additional verified Bilkent accounts, test join/leave, member-only feeds,
   RSVP cleanup on leaving, community settings denial for ordinary members, and
   admin handover between accounts.
5. With enough eligible members for a majority, test a removal proposal from
   proposal through voting and finalization. Check that removing a community
   admin requires a platform decision and an eligible replacement.
6. Check the signed-in community, settings, voting, and platform-admin screens
   on a phone. Public-page mobile checks are automated; these screens still need
   real session checks.
7. Use a disposable community to verify deployed suspension/restoration preserves
   members and content and prevents activity while suspended.
8. Set `SUPPORT_EMAIL` to a monitored public contact inbox in Vercel and redeploy.
   Check `/rules`, `/privacy`, and `/support`, test the email links, and confirm
   someone will handle reports and privacy/deletion requests. These pages are
   available without signing in; support requests use email rather than an app inbox.

The next release milestone is a small student pilot after these checks, followed
by fixes based on pilot feedback. More features can follow that feedback.

## Installed-app checks

The app now includes a manifest, app icons, production service worker, and `/install`
instructions. Automated browser tests cover worker activation, public asset caching,
offline fallback, reconnecting to login, and simulated install events. Actual OS
installation still needs a real iPhone and Android check after Vercel deploys.
Test launching from the home screen, signup/recovery email links, sign-in/out,
event sharing, the on-screen keyboard, and opening the app again after an update.
Private pages and mutations require a connection; there is no offline data store
or queued attendance, voting, or note submission.

## Notification checks

Apply `0013_notifications.sql` after `0012_event_participant_notes.sql`. New activity
then creates private in-app alerts; older activity is not backfilled. Verify the
bell, inbox, opening sources, individual read/unread controls, and mark-all with
multiple accounts. Check a member's announcement/event alerts, an attendee's event
changes, a participant's private reply, and the organizer's private note alert.
Verify the former admin cannot read note alerts after handover.

Phone push now has an opt-in control, device/session registration, private delivery
queue, and service-worker handlers. Apply `0014_web_push.sql` and complete
[push setup](push-notifications.md) before enabling it in production. Verify the
INSERT webhook and minute retry job, then test actual delivery on iPhone/Android,
generic lock-screen text, inbox opening, opt-out, and sign-out. Automated tests
simulate delivery and permission outcomes; no real device messages were sent.
