"use client";

import { useActionState, useRef, useState } from "react";
import { moderateCommunity, type ModerationState } from "@/app/actions/moderation";
import { FormError } from "@/app/components/AuthCard";
import type { Community } from "@/lib/communities/shared";

export default function ModerationForm({ community }: { community: Pick<Community, "id" | "name" | "status"> }) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const suspending = community.status === "approved";
  if (!suspending && community.status !== "suspended") return null;
  function close(message = "") {
    setOpen(false); setNotice(message);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  return (
    <div className="mt-4">
      {notice && <p role="status" className="mb-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}
      {open ? <ModerationConfirmation community={community} onCancel={() => close()} onSaved={() => close(suspending ? "Community suspended. Memberships and content were preserved." : "Community restored and visible in discovery again.")} /> : (
        <button ref={trigger} type="button" onClick={() => { setNotice(""); setOpen(true); }} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${suspending ? "border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950" : "border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950"}`}>
          {suspending ? "Suspend community" : "Restore community"}
        </button>
      )}
    </div>
  );
}

function ModerationConfirmation({ community, onCancel, onSaved }: {
  community: Pick<Community, "id" | "name" | "status">; onCancel: () => void; onSaved: () => void;
}) {
  const suspending = community.status === "approved";
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [state, action, pending] = useActionState<ModerationState, FormData>(async (_previous, data) => {
    const result = await moderateCommunity(community.id, data);
    if (result.saved) onSaved();
    return result;
  }, {});
  return (
    <form action={action} className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5">
      <input type="hidden" name="decision" value={suspending ? "suspend" : "restore"} />
      <p className="font-semibold">{suspending ? "Suspend" : "Restore"} {community.name}?</p>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{suspending ? "This hides the community from discovery and pauses joining, settings, posts, events, and voting. Existing members and content remain. Regular members can still leave." : "The community returns to discovery and normal activity resumes. Existing event dates and vote deadlines are unchanged; overdue votes can be finalized after restoration."}</p>
      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">Reason<textarea name="reason" autoFocus required minLength={10} maxLength={1000} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-3" /></label>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">Recorded in platform moderation history. Suspension reasons are also visible on the suspended community page.</p>
        <label className="flex items-start gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200"><input type="checkbox" name="confirmed" value="yes" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1 h-4 w-4 shrink-0" /><span>I confirm that I want to {suspending ? "suspend" : "restore"} this community.</span></label>
      </fieldset>
      <FormError message={state.error} />
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={pending} onClick={onCancel} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-medium disabled:opacity-50">Cancel</button>
        <button type="submit" disabled={pending || !confirmed} className={`rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-50 ${suspending ? "bg-red-600 hover:bg-red-700" : "bg-emerald-700 hover:bg-emerald-800"}`}>{pending ? "Saving..." : suspending ? "Confirm suspension" : "Confirm restoration"}</button>
      </div>
    </form>
  );
}
