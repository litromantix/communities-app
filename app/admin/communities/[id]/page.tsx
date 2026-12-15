import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { getCommunity } from "@/lib/communities";
import { getModerationHistory } from "@/lib/moderation";
import ModerationForm from "../../ModerationForm";
export const metadata: Metadata = { title: "Moderation history | Bilkent Comms" };

export default async function ModerationHistoryPage({ params }: PageProps<"/admin/communities/[id]">) {
  const profile = await getCurrentProfile();
  if (!profile?.is_platform_admin) notFound();
  const { id } = await params;
  const community = await getCommunity(id);
  if (!community || !["approved","suspended"].includes(community.status)) notFound();
  const { entries, error } = await getModerationHistory(id);
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/admin#community-moderation" className="text-sm font-medium text-indigo-700 dark:text-indigo-300">&larr; Back to platform moderation</Link>
      <h1 className="mt-5 break-words text-3xl font-bold tracking-tight">{community.name}</h1>
      <p className="mt-2 text-sm capitalize text-slate-500 dark:text-slate-400">Current status: {community.status}</p>
      <ModerationForm community={community} />
      <h2 className="mt-8 text-xl font-semibold">Moderation history</h2>
      {error ? <p role="alert" className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950 p-4 text-sm text-amber-800 dark:text-amber-200">{error}</p> : !entries.length ? <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No suspension or restoration actions recorded.</p> : (
        <ol className="mt-5 space-y-4">{entries.map((entry) => (
          <li key={entry.id} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
            <p className="font-semibold">{entry.decision === "suspend" ? "Suspended" : "Restored"} by {entry.actor?.full_name ?? "Platform admin"}</p>
            <time dateTime={entry.performed_at} className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Istanbul",dateStyle:"medium",timeStyle:"short"}).format(new Date(entry.performed_at))} (Istanbul)</time>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600 dark:text-slate-300">{entry.reason}</p>
          </li>
        ))}</ol>
      )}
      {entries.length === 50 && <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">Showing the latest 50 moderation actions.</p>}
    </main>
  );
}
