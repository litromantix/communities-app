# Launch readiness

Review date: 26 November 2026.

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
