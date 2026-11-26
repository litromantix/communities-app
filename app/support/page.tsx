import type { Metadata } from "next";
import Link from "next/link";
import InformationPage from "@/app/components/InformationPage";

export const metadata: Metadata = { title: "Support & contact | Bilkent Comms" };

export default function SupportPage() {
  const configuredEmail = process.env.SUPPORT_EMAIL?.trim();
  const email = configuredEmail && /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(configuredEmail)
    ? configuredEmail : null;
  const topics = [
    { title: "Report a bug", subject: "Bilkent Comms: bug report", detail: "Include the page link, what you expected, what happened, and your device or browser. Remove personal information from screenshots." },
    { title: "Report a safety concern", subject: "Bilkent Comms: private safety report", detail: "Include the community or event link and a factual description. Share only the information needed to understand the concern. Email goes to platform support, rather than a public community post." },
    { title: "Account or privacy request", subject: "Bilkent Comms: account or privacy request", detail: "For account deletion, data access, or corrections, write from your registered university email. Tell us what you need; identity checks and requests are handled manually." },
  ];

  return (
    <InformationPage title="Support & contact" description="Get help with your account, report a problem, or raise a private concern with platform support.">
      <section>
        <h2>Contact platform support</h2>
        {email ? <p>Email <a href={`mailto:${email}`}>{email}</a>. Choose a topic below to start an email. Sending an email does not automatically change an account or moderation decision.</p>
          : <p>Our support email is being set up. Email reporting and account-deletion requests are not available here yet. Please check back for contact details.</p>}
      </section>
      {topics.map(topic => (
        <section key={topic.subject}>
          <h2>{topic.title}</h2>
          <p>{topic.detail}</p>
          {email && <a className="mt-3 inline-block py-2" href={`mailto:${email}?subject=${encodeURIComponent(topic.subject)}`}>{topic.title} by email <span aria-hidden="true">&rarr;</span></a>}
        </section>
      ))}
      <section>
        <h2>Trouble signing in?</h2>
        <p><Link href="/forgot-password">Reset your password</Link> or <Link href="/resend-verification">request another verification email</Link>. Check your spam folder and use the university address you registered with.</p>
      </section>
      <section>
        <h2>Keep your account safe</h2>
        <p>Never send your password, session cookies, or verification and password-reset links. Support does not need them. Avoid sharing other people&apos;s private information unnecessarily.</p>
        <p className="mt-3">Support is not monitored as an emergency service. If someone is in immediate danger, contact local emergency services or campus security directly.</p>
      </section>
    </InformationPage>
  );
}
