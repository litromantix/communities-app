import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { getCommunity, getMembers, getMyRole } from "@/lib/communities";
import { getRemovalProposals } from "@/lib/governance";
import CommunityVotes from "./CommunityVotes";
export const metadata: Metadata = { title: "Community votes | Bilkent Comms" };

export default async function VotesPage({ params }: PageProps<"/communities/[id]/votes">) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/login?next=${encodeURIComponent(`/communities/${id}/votes`)}`);
  const [community, role] = await Promise.all([getCommunity(id), getMyRole(id, profile.id)]);
  if (!community || community.status !== "approved") notFound();
  if (!role) redirect(`/communities/${id}`);
  const [result, members] = await Promise.all([getRemovalProposals(id), getMembers(id)]);
  const targets = members.flatMap((m) => m.profile && m.profile.id !== profile.id ? [{ id: m.profile.id, full_name: m.profile.full_name, role: m.role }] : []);
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <Link href={`/communities/${id}`} className="text-sm font-medium text-indigo-700 dark:text-indigo-300">&larr; Back to community</Link>
      <h1 className="mt-5 text-3xl font-bold tracking-tight">Community votes</h1>
      <p className="mt-2 text-slate-500 dark:text-slate-400">{community.name}</p>
      <div className="mt-6 rounded-2xl border border-indigo-100 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950 p-5 text-sm leading-relaxed text-indigo-950 dark:text-indigo-100">Votes last 72 hours. Removal needs more than half of all eligible members to vote yes. The affected member cannot vote, but can respond. Individual ballots are private; totals appear after voting closes. A vote against an admin always goes to platform review.</div>
      {result.error ? <p role="alert" className="mt-6 rounded-xl bg-amber-50 dark:bg-amber-950 p-4 text-sm text-amber-800 dark:text-amber-200">{result.error}</p> : (
        <CommunityVotes communityId={id} userId={profile.id} proposals={result.proposals} targets={targets} serverNow={result.serverNow} />
      )}
    </main>
  );
}
