import type { Metadata } from "next";
import Link from "next/link";
import InformationPage from "@/app/components/InformationPage";

export const metadata: Metadata = { title: "Privacy | Bilkent Comms" };

export default function PrivacyPage() {
  return (
    <InformationPage title="Privacy information" description="How Bilkent Comms uses account and community information, and who can see it. Updated 15 December 2026.">
      <section>
        <h2>Information stored by the app</h2>
        <ul>
          <li>Your university email and authentication information are handled by Supabase Auth. The app uses your email domain to assign your university and restrict account access.</li>
          <li>Your profile contains your name, university, optional department and bio, and any saved avatar URL.</li>
          <li>Community records include requests, memberships and roles, announcements, events, attendance responses, removal proposals and responses, ballots, and moderation decisions with timestamps.</li>
          <li>Course spaces store a course code and title, semester, optional section, memberships, exam names and maximum scores, and any exam scores you voluntarily share.</li>
        </ul>
        <p className="mt-3">These records support sign-in, community discovery, member access, event attendance, and moderation.</p>
      </section>
      <section>
        <h2>Who can see what</h2>
        <ul>
          <li>Approved community details, tags, icons, and member counts are public. Community records also contain an identifier for their creator.</li>
          <li>Signed-in users can read profiles and community memberships. Keep your name, department, and bio appropriate for other students to see. Your email is not displayed as part of your public profile.</li>
          <li>Course spaces are discoverable by signed-in students at your university. If you choose to share an exam score, your profile name and score are visible to everyone who joins that course space. This is not anonymous. Enrollment and scores are self-reported and are not verified against university records. Course-space membership is separate from community membership.</li>
          <li>Announcements, events, and attendance responses are available to members of approved communities. Marking yourself as going is linked to your account; it is not anonymous.</li>
          <li>Event questions and preferences sent as a note, and the organizer&apos;s reply, are private to their author and current community admins through the app. You can remove your own note; leaving the community also removes it.</li>
          <li>Your notification inbox is visible only to you. It stores activity references and read status, with generic messages instead of private note contents. Notifications stop being accessible when you lose permission to view their source.</li>
          <li>Removal proposals, responses, and review notes can be read by community members and platform admins. Individual ballot choices are private through the app, including from admins; a voter can see their own choice.</li>
          <li>Platform admins can review community requests and moderation history. Members can see a suspended community and its suspension reason.</li>
        </ul>
        <p className="mt-3">App access rules do not prevent authorized database operators from accessing stored records to maintain the service. Do not put sensitive personal information in profiles, posts, or proposals.</p>
        <p className="mt-3">If you choose to share an event, its title, time, location, and link are included in the message you share through WhatsApp or another app. Recipients still need to sign in and join the community to view the event on this site.</p>
      </section>
      <section>
        <h2>Hosting, authentication, and session cookies</h2>
        <p>The app is hosted on Vercel and uses Supabase for authentication and database storage. Authentication emails are sent using the email service configured for the project. These providers process information needed to deliver the service and may retain operational logs.</p>
        <p className="mt-3">Persistent Supabase session cookies keep you signed in across visits and refresh your session without storing your password. Logging out ends the session on the current browser or app; other devices stay signed in. Browser data removal, revoked sessions, and authentication-provider limits can still require a new login. The app does not currently include advertising trackers or a separate analytics integration.</p>
        <p className="mt-3">Your light or dark theme preference is stored in this browser, separately from your account. Without a saved choice, the app follows your device&apos;s color setting.</p>
        <p className="mt-3">The installable app stores its icons and a generic offline page on your device. Its offline cache does not store profiles, community content, event notes, or account actions.</p>
        <p className="mt-3">If you enable push notifications, we store this device&apos;s push subscription and associate it with your signed-in session. Your browser&apos;s push provider processes encrypted delivery messages. Notification previews are generic and do not include community names or private notes. You can disable this device in Notifications; logging out also removes its enrollment. Delivery is best effort and may be delayed by your device or browser.</p>
      </section>
      <section>
        <h2>Keeping and removing information</h2>
        <p>There is currently no automatic retention schedule for account and community records. Leaving a community removes that membership and its event attendance responses; it does not delete your account, authored posts, or historical proposals and ballots.</p>
        <p className="mt-3">You can edit your name, department, and bio on your profile. Community admins can edit or delete announcements. Account deletion is not yet available as a self-service button.</p>
        <p className="mt-3">You can update or remove your own shared exam scores. Leaving a course space removes all your shared scores in that space; course and exam definitions remain for classmates. Removing a score cannot erase copies already seen or saved by other people.</p>
        <p className="mt-3">For an account-deletion request, a copy or correction of your information, or a privacy concern, <Link href="/support">contact support</Link> from your registered university email. Requests are handled manually; support will confirm your identity and explain what can be removed or retained, including relevant provider copies.</p>
      </section>
    </InformationPage>
  );
}
