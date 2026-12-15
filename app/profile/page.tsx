import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getJoinedCommunities,
  getMyCommunityRequests,
  gradientFor,
  type CommunityStatus,
} from "@/lib/communities";
import { getCurrentProfile } from "@/lib/profile";
import ProfileForm from "./ProfileForm";

export const metadata: Metadata = { title: "Your profile · Bilkent Comms" };

const STATUS_STYLES: Record<CommunityStatus, string> = {
  pending: "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300",
  approved: "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300",
  rejected: "bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300",
  suspended: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
};

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const query = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/profile");

  const [joined, requests] = await Promise.all([
    getJoinedCommunities(profile.id),
    getMyCommunityRequests(profile.id),
  ]);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      {query.passwordUpdated === "1" && <p role="status" className="mb-6 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">Password updated. Use your new password the next time you log in.</p>}
      <header>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Your profile</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          {profile.university?.name} · Visible to other signed-in students
        </p>
      </header>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="min-w-0 rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-6">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 dark:bg-indigo-900 text-xl font-bold text-indigo-700 dark:text-indigo-300">{profile.full_name.charAt(0).toUpperCase()}</span>
            <div className="min-w-0"><h2 className="font-semibold">Personal details</h2><p className="text-sm text-slate-500 dark:text-slate-400">Let your community get to know you.</p></div>
          </div>
          <ProfileForm profile={profile} />
        </section>

        <div className="min-w-0 space-y-8">
          <section>
            <h2 className="text-xl font-bold tracking-tight">Your communities</h2>
            {joined.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 p-6 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                You haven&apos;t joined any communities yet.{" "}
                <Link href="/communities" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
                  Explore
                </Link>
              </p>
            ) : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {joined.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/communities/${c.id}`}
                      className="flex items-center gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-3 transition hover:border-indigo-200 dark:hover:border-indigo-800 hover:shadow-md"
                    >
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xl ${gradientFor(c.color)}`}
                      >
                        {c.icon}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{c.name}</span>
                        {c.status === "suspended" && <span className="block text-xs font-semibold text-red-700 dark:text-red-300">Suspended</span>}
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {c.member_count} {c.member_count === 1 ? "member" : "members"}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold tracking-tight">Your requests</h2>
              <Link
                href="/communities/new"
                className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300"
              >
                + New
              </Link>
            </div>

            {requests.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 p-6 text-sm leading-relaxed text-slate-500 dark:text-slate-400">You haven&apos;t created any communities yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900">
                {requests.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/communities/${c.id}`}
                      className="flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50 dark:hover:bg-slate-950"
                    >
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xl ${gradientFor(c.color)}`}
                      >
                        {c.icon}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium capitalize ${STATUS_STYLES[c.status]}`}
                      >
                        {c.status}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
