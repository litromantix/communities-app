import type { Metadata } from "next";
import Link from "next/link";
import InformationPage from "@/app/components/InformationPage";

export const metadata: Metadata = { title: "Community rules | Bilkent Comms" };

export default function RulesPage() {
  return (
    <InformationPage title="Community rules" description="Help make campus communities welcoming, useful, and fair. These rules apply to profiles, community details, announcements, events, and removal proposals.">
      <section>
        <h2>Treat people with respect</h2>
        <ul>
          <li>No harassment, threats, discrimination, bullying, or targeted humiliation.</li>
          <li>Disagree with ideas respectfully. Do not organize harassment or retaliate against someone for raising a concern.</li>
          <li>Do not share another person&apos;s private information or private conversations without their permission.</li>
        </ul>
      </section>
      <section>
        <h2>Keep it honest and relevant</h2>
        <ul>
          <li>Use your own university account. Do not impersonate students, communities, or university staff.</li>
          <li>No scams, spam, deceptive links, or repeated unwanted promotion.</li>
          <li>Keep posts and events relevant to the community. Share content you have permission to use.</li>
          <li>Give accurate event information and update or cancel an event if plans change.</li>
        </ul>
      </section>
      <section>
        <h2>Share exam scores responsibly</h2>
        <p>Sharing a score is optional. Only submit your own scores, be honest, and never pressure another student to share. Named scores are visible to members of the course space; do not repost classmates&apos; scores elsewhere without permission. Course spaces and their statistics are student-created and are not official university records.</p>
      </section>
      <section>
        <h2>Members have a voice</h2>
        <p>Community admins manage community details, announcements, and events. They cannot directly remove another member. Members can propose removal with a reason, and the affected person can respond.</p>
        <p className="mt-3">Voting lasts 72 hours. Removal needs support from more than half of the eligible members recorded when the proposal opens, excluding the affected person. Not voting does not lower that threshold. Individual choices are private in the app; totals appear after voting closes.</p>
        <p className="mt-3">A successful vote about a regular member removes their membership after finalization and blocks rejoining for seven days. A successful vote involving a community admin goes to a platform admin for a decision. A current admin is never automatically removed by a vote.</p>
      </section>
      <section>
        <h2>Platform moderation</h2>
        <p>Platform admins review community requests, decide qualifying admin-removal cases, and can suspend or restore communities with a recorded reason. Suspension pauses community activity while preserving existing members and content.</p>
        <p className="mt-3">Use removal proposals responsibly. State specific concerns without insults, speculation, or unnecessary personal details. For sensitive concerns, contact support privately instead of posting them in a proposal.</p>
      </section>
      <section>
        <h2>Raise a concern</h2>
        <p>Visit <Link href="/support">Support &amp; contact</Link> to report abuse, ask for help, or request a review of a moderation decision. Include the community link and a brief explanation. This app is not an emergency service.</p>
      </section>
    </InformationPage>
  );
}
