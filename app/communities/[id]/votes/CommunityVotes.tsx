"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { proposeRemoval, castRemovalVote, respondToRemoval, finalizeRemovalVote, type GovernanceState } from "@/app/actions/governance";
import { FormError, SubmitButton } from "@/app/components/AuthCard";
import { removalStatus, removalThreshold, type RemovalProposal } from "@/lib/governance/shared";

const input = "mt-2 w-full min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-3";
const deadline = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

export default function CommunityVotes({ communityId, userId, proposals, targets, serverNow }: {
  communityId: string; userId: string; proposals: RemovalProposal[];
  targets: { id: string; full_name: string; role: string }[]; serverNow: number;
}) {
  const router = useRouter();
  useEffect(() => {
    const next = proposals.filter((p) => p.status === "voting" && Date.parse(p.expires_at) > serverNow).map((p) => Date.parse(p.expires_at));
    if (!next.length) return;
    const timer = setTimeout(() => router.refresh(), Math.max(100, Math.min(...next) - Date.now() + 500));
    return () => clearTimeout(timer);
  }, [proposals, serverNow, router]);
  return (
    <div className="mt-6 space-y-6">
      {targets.length >= 2 ? <ProposalForm communityId={communityId} targets={targets} /> : <p className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 text-sm text-slate-600 dark:text-slate-300">At least three total members are needed to open a proposal: the affected person and two eligible voters.</p>}
      {!proposals.length && <p className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 p-8 text-center text-slate-500 dark:text-slate-400">No removal proposals.</p>}
      {proposals.map((p) => {
        const expired = Date.parse(p.expires_at) <= serverNow;
        return (
          <article key={p.id} className="min-w-0 rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-7">
            <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">{removalStatus[p.status]}</p>
            <h2 className="mt-2 text-xl font-semibold">Proposal concerning {p.target_name}</h2>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Proposed by {p.proposer_name}. Voting closes {deadline(p.expires_at)} (Istanbul).</p>
            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700 dark:text-slate-200">{p.reason}</p>
            <p className="mt-4 text-sm font-medium text-slate-700 dark:text-slate-200">{removalThreshold(p.eligible_count)} yes votes required from {p.eligible_count} eligible voters.</p>
            {p.yes_count !== null && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Final support: {p.yes_count} yes votes.</p>}
            {p.response && <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-950 p-4"><h3 className="text-sm font-semibold">Affected member&apos;s response</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600 dark:text-slate-300">{p.response}</p></div>}
            {p.review_note && <p className="mt-4 whitespace-pre-wrap break-words text-sm text-slate-600 dark:text-slate-300"><strong>Platform review:</strong> {p.review_note}</p>}
            {p.status === "voting" && !expired && p.eligible_to_vote && <VoteButtons communityId={communityId} proposal={p} />}
            {p.status === "voting" && !expired && p.target_id === userId && <ResponseForm communityId={communityId} proposal={p} />}
            {p.status === "voting" && !expired && !p.eligible_to_vote && p.target_id !== userId && <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">You are not in this vote&apos;s eligible membership snapshot.</p>}
            {p.status === "voting" && expired && <div className="mt-4"><p className="mb-3 text-sm text-slate-500 dark:text-slate-400">Voting has ended. Finalize to apply the result or send it for platform review.</p><FinalizeButton communityId={communityId} proposalId={p.id} /></div>}
            {p.status === "pending_review" && <p className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950 p-4 text-sm text-amber-900 dark:text-amber-200">Platform admins have a review request. The community admin stays in place until they decide.</p>}
          </article>
        );
      })}
      {proposals.length === 20 && <p className="text-xs text-slate-500 dark:text-slate-400">Showing active proposals and recent history, up to 20 entries.</p>}
    </div>
  );
}
function ProposalForm({ communityId, targets }: { communityId: string; targets: { id: string; full_name: string; role: string }[] }) {
  const [target, setTarget] = useState(""); const [reason, setReason] = useState(""); const [confirmed, setConfirmed] = useState(false);
  const [state, action, pending] = useActionState<GovernanceState, FormData>(async (_previous, data) => {
    const result = await proposeRemoval(communityId, data);
    if (result.saved) { setTarget(""); setReason(""); setConfirmed(false); }
    return result;
  }, {});
  return (
    <details className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
      <summary className="cursor-pointer font-semibold">Open a removal proposal</summary>
      <form action={action} className="mt-5 space-y-4">
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">Explain the concern fairly. The member can respond. Failed proposals have a seven-day cooldown; removal prevents rejoining for seven days.</p>
        <fieldset disabled={pending} className="min-w-0 space-y-4">
          <label className="block text-sm font-medium">Affected member<select name="target" required className={input} value={target} onChange={(e) => setTarget(e.target.value)}><option value="" disabled>Choose a member</option>{targets.map((t) => <option key={t.id} value={t.id}>{t.full_name}{t.role === "admin" ? " (community admin: platform review required)" : ""}</option>)}</select></label>
          <label className="block text-sm font-medium">Reason<textarea name="reason" required minLength={20} maxLength={1000} rows={4} className={input} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <label className="flex items-start gap-3 text-sm leading-relaxed"><input type="checkbox" name="confirmed" value="yes" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 h-4 w-4 shrink-0" /><span>I understand this opens a community vote visible to members, including the affected person.</span></label>
        </fieldset>
        <FormError message={state.error} />
        {state.saved && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">Proposal opened. Cast your own ballot below if you wish.</p>}
        <SubmitButton pending={pending}>Open 72-hour vote</SubmitButton>
      </form>
    </details>
  );
}
function VoteButtons({ communityId, proposal }: { communityId: string; proposal: RemovalProposal }) {
  const [state, action, pending] = useActionState<GovernanceState, FormData>((_previous, data) => castRemovalVote(communityId, proposal.id, String(data.get("choice") ?? "")), {});
  return (
    <form action={action} className="mt-5 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
      <p className="text-sm text-slate-600 dark:text-slate-300">Your private ballot: {proposal.my_vote === null ? "not cast" : proposal.my_vote ? "yes, support removal" : "no, keep member"}. You can change it until voting closes.</p>
      <div className="flex flex-wrap gap-3">
        <button name="choice" value="yes" disabled={pending} aria-pressed={proposal.my_vote === true} className="rounded-xl border border-red-200 dark:border-red-800 px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-300 aria-pressed:bg-red-50 dark:aria-pressed:bg-red-950 disabled:opacity-50">Yes, support removal</button>
        <button name="choice" value="no" disabled={pending} aria-pressed={proposal.my_vote === false} className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 aria-pressed:bg-slate-100 dark:aria-pressed:bg-slate-800 disabled:opacity-50">No, keep member</button>
      </div>
      <FormError message={state.error} />
      {state.saved && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">Private ballot saved.</p>}
    </form>
  );
}
function ResponseForm({ communityId, proposal }: { communityId: string; proposal: RemovalProposal }) {
  const [response, setResponse] = useState(proposal.response ?? "");
  const [state, action, pending] = useActionState<GovernanceState, FormData>((_previous, data) => respondToRemoval(communityId, proposal.id, data), {});
  return <form action={action} className="mt-4 space-y-3"><label className="block text-sm font-medium">Your response<textarea name="response" required maxLength={1000} rows={3} disabled={pending} className={input} value={response} onChange={(e) => setResponse(e.target.value)} /></label><FormError message={state.error} />{state.saved && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">Response saved.</p>}<SubmitButton pending={pending}>Save response</SubmitButton></form>;
}
function FinalizeButton({ communityId, proposalId }: { communityId: string; proposalId: string }) {
  const [state, action, pending] = useActionState<GovernanceState>(() => finalizeRemovalVote(communityId, proposalId), {});
  return <form action={action} className="space-y-3"><button disabled={pending} className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Finalizing..." : "Finalize vote"}</button><FormError message={state.error} /></form>;
}
