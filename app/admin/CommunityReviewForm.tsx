"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { reviewCommunity, type CommunityReviewState } from "@/app/actions/communities";
import { FormError } from "@/app/components/AuthCard";

export default function CommunityReviewForm({ communityId }: { communityId: string }) {
  const [state, action, pending] = useActionState<CommunityReviewState, FormData>(reviewCommunity, {});
  const [reason, setReason] = useState("");
  const router = useRouter();
  return (
    <form action={action} className="mt-5 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
      <input type="hidden" name="communityId" value={communityId} />
      <fieldset disabled={pending} className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
        <label className="min-w-0 flex-1 text-sm font-medium text-slate-700 dark:text-slate-200">Review note <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
          <input name="reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={300} placeholder="Reason shown to the creator if rejected" className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/50 px-3.5 py-3" />
        </label>
        <div className="flex gap-2">
          <button name="decision" value="reject" className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400 disabled:opacity-50">Reject</button>
          <button name="decision" value="approve" className="rounded-xl bg-emerald-700 px-4 py-3 text-sm font-medium text-white disabled:opacity-50">{pending ? "Reviewing..." : "Approve"}</button>
        </div>
      </fieldset>
      <FormError message={state.error} />
      {state.error && <button type="button" onClick={() => router.refresh()} className="text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:underline">Refresh requests</button>}
    </form>
  );
}
