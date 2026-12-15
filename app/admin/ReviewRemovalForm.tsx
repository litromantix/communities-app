"use client";
import { useActionState, useState } from "react";
import { reviewAdminRemoval, type GovernanceState } from "@/app/actions/governance";
import { FormError, SubmitButton } from "@/app/components/AuthCard";
import type { RemovalReview } from "@/lib/governance/shared";

export default function ReviewRemovalForm({ review }: { review: RemovalReview }) {
  const [decision, setDecision] = useState("keep");
  const [replacement, setReplacement] = useState("");
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [state, action, pending] = useActionState<GovernanceState, FormData>((_previous, data) => reviewAdminRemoval(review.community_id, review.id, data), {});
  return (
    <form action={action} className="mt-5 space-y-4 border-t border-slate-100 dark:border-slate-800 pt-5">
      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <label className="block text-sm font-medium">Decision<select name="decision" value={decision} onChange={(e) => { setDecision(e.target.value); setConfirmed(false); }} className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-3"><option value="keep">Keep member</option><option value="remove">Remove member</option></select></label>
        {decision === "remove" && review.target_is_admin && <label className="block text-sm font-medium">Replacement community admin<select name="replacement" value={replacement} required onChange={(e) => setReplacement(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-3"><option value="" disabled>Choose an existing regular member</option>{review.candidates.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></label>}
        {decision === "remove" && review.target_is_admin && !review.candidates.length && <p className="text-sm text-red-700 dark:text-red-300">No eligible replacement is available. You can keep the member or review later.</p>}
        <label className="block text-sm font-medium">Review note (visible to community members)<textarea name="note" required minLength={10} maxLength={1000} rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-3" /></label>
        <label className="flex items-start gap-3 text-sm leading-relaxed"><input type="checkbox" name="confirmed" value="yes" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 h-4 w-4 shrink-0" /><span>I confirm this decision.{decision === "remove" ? " The member will be removed and cannot rejoin for seven days." : " The member will stay and the proposal will close."}</span></label>
      </fieldset>
      <FormError message={state.error} />
      <SubmitButton pending={pending}>Record platform decision</SubmitButton>
    </form>
  );
}
