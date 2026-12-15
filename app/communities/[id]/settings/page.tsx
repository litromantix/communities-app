import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCategories, getCommunity, getMyRole, getAdminTransferCandidates } from "@/lib/communities";
import { getCurrentProfile } from "@/lib/profile";
import CommunityForm from "@/app/components/CommunityForm";
import AdminTransferForm from "./AdminTransferForm";

export const metadata: Metadata = { title: "Community settings | Bilkent Comms" };

export default async function CommunitySettingsPage({ params }: PageProps<"/communities/[id]/settings">) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/login?next=${encodeURIComponent(`/communities/${id}/settings`)}`);
  const [community, role] = await Promise.all([getCommunity(id), getMyRole(id, profile.id)]);
  if (!community || community.status !== "approved" || role !== "admin") notFound();
  const [categories, transferCandidates] = await Promise.all([getCategories(), getAdminTransferCandidates(id)]);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <Link href={`/communities/${id}`} className="text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400">&larr; Back to community</Link>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
        <header className="min-w-0 lg:sticky lg:top-28">
          <span className="text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">Community settings</span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">Make it yours</h1>
          <p className="mt-3 break-words font-medium text-slate-700 dark:text-slate-200">{community.name}</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">Keep your community&apos;s details up to date so students know what to expect. Preview its appearance as you edit.</p>
          <div className="mt-6 rounded-2xl border border-indigo-100 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/60 p-4 text-sm leading-relaxed text-indigo-900 dark:text-indigo-200">Changes go live as soon as you save. Community approval and admin access are managed separately.</div>
          <Link href={`/communities/${id}`} className="mt-6 inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-950">Return without saving</Link>
        </header>
        <div className="min-w-0 space-y-6">
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-5 shadow-sm sm:p-8">
            <CommunityForm categories={categories} community={community} />
          </div>
          <AdminTransferForm communityId={id} {...transferCandidates} />
        </div>
      </div>
    </main>
  );
}
