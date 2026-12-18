import Link from "next/link";

const steps = [
  { title: "Verify your university email", text: "Sign up with your Bilkent email and follow the verification link." },
  { title: "Find a community that fits", text: "Join a community or create one around your interests." },
  { title: "Take part on campus", text: "Catch up on announcements and join upcoming events." },
];

const features = [
  { label: "Stay in the loop", title: "Updates in one place", text: "Announcements from your community admins." },
  { label: "Make plans", title: "Events you can join", text: "Find meetups, mark yourself as going, and message the organizer." },
  { label: "Have a say", title: "A voice for members", text: "Members vote on removal proposals. Removing an admin requires platform review." },
];

export default function PlatformGuide() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16">
      <section id="how-it-works" aria-labelledby="how-it-works-heading" className="scroll-mt-36 rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-6 sm:p-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Getting started</p>
            <h2 id="how-it-works-heading" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">How it works</h2>
          </div>
          <Link href="/signup" className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700">Get started</Link>
        </div>
        <ol className="mt-8 grid gap-7 md:grid-cols-3 md:gap-8">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 dark:bg-indigo-950 text-sm font-semibold text-indigo-700 dark:text-indigo-300">{index + 1}</span>
              <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-50">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="features-heading" className="pt-12 sm:pt-16">
        <h2 id="features-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">Inside your community</h2>
        <div className="mt-7 grid gap-7 md:grid-cols-3 md:gap-8">
          {features.map(feature => (
            <article key={feature.title} className="border-t-2 border-indigo-100 dark:border-indigo-900 pt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">{feature.label}</p>
              <h3 className="mt-2 text-lg font-semibold tracking-tight">{feature.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{feature.text}</p>
            </article>
          ))}
        </div>
        {/* <p className="mt-7 text-sm leading-relaxed text-slate-500 dark:text-slate-400">Announcements and events are for members of the community. Read our <Link href="/rules" className="font-medium text-indigo-700 dark:text-indigo-300 underline underline-offset-4">community rules</Link> and <Link href="/privacy" className="font-medium text-indigo-700 dark:text-indigo-300 underline underline-offset-4">privacy information</Link> for more about participation and visibility.</p> */}
      </section>
    </div>
  );
}
