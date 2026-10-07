import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMyCommunityRequests, gradientFor, type CommunityStatus } from "@/lib/communities";
import { getCurrentProfile } from "@/lib/profile";
import ProfileForm from "./ProfileForm";

export const metadata: Metadata = { title: "Your profile · Bilkent Comms" };

const STATUS_STYLES: Record<CommunityStatus, string> = {
  pending: "bg-amber-50 text-amber-700",
  approved: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  suspended: "bg-slate-100 text-slate-600",
};

export default async function ProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/profile");

  const requests = await getMyCommunityRequests(profile.id);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-8 px-6 py-12">
      <section>
        <h1 className="text-3xl font-bold tracking-tight">Your profile</h1>
        <p className="mt-1 text-slate-500">
          {profile.university?.name} · Visible to other signed-in students
        </p>
        <div className="mt-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
          <ProfileForm profile={profile} />
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between">
          <h2 className="text-xl font-bold tracking-tight">Communities you created</h2>
          <Link
            href="/communities/new"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            + New
          </Link>
        </div>

        {requests.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">You haven&apos;t created any communities yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 rounded-3xl border border-slate-200/80 bg-white">
            {requests.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/communities/${c.id}`}
                  className="flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xl ${gradientFor(c.color)}`}
                  >
                    {c.icon}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${STATUS_STYLES[c.status]}`}
                  >
                    {c.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
