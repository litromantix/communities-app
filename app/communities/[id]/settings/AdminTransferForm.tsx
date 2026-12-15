"use client";

import { useActionState, useId, useRef, useState } from "react";
import { transferCommunityAdmin, type AdminTransferState } from "@/app/actions/admin-transfer";
import { FormError } from "@/app/components/AuthCard";
import type { AdminTransferCandidate } from "@/lib/communities/shared";

export default function AdminTransferForm({ communityId, candidates, error }: {
  communityId: string;
  candidates: AdminTransferCandidate[];
  error?: string;
}) {
  const [selectedId, setSelectedId] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [state, action, pending] = useActionState<AdminTransferState, FormData>(
    transferCommunityAdmin.bind(null, communityId), {},
  );
  const selected = candidates.find((candidate) => candidate.id === selectedId);
  const confirmationId = useId();
  const continueButton = useRef<HTMLButtonElement>(null);

  return (
    <section aria-labelledby="admin-transfer-heading" className="rounded-3xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 p-5 sm:p-8">
      <h2 id="admin-transfer-heading" className="text-lg font-semibold">Transfer admin role</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">Hand over community settings, announcements, and events to another existing member. You will stay in the community as a regular member and can leave afterward.</p>
      {error ? <div className="mt-4"><FormError message={error} /></div> : candidates.length === 0 ? (
        <p className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-500 dark:text-slate-400">There are no eligible members yet. Another student must join before you can transfer the admin role.</p>
      ) : (
        <form action={action} className="mt-5 space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">New community admin</span>
            <select name="newAdmin" required value={selectedId} disabled={pending || confirming}
              onChange={(event) => { setSelectedId(event.target.value); setConfirmed(false); }}
              className="mt-1.5 w-full min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-3 disabled:bg-slate-50 dark:disabled:bg-slate-950">
              <option value="" disabled>Choose an existing member</option>
              {candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>{candidate.full_name}{candidate.department ? ` - ${candidate.department}` : ""}</option>
              ))}
            </select>
          </label>
          {/* Disabled selects are not submitted; keep the confirmed recipient fixed. */}
          {confirming && <input type="hidden" name="newAdmin" value={selectedId} />}
          {confirming && selected ? (
            <div id={confirmationId} className="space-y-4 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4">
              <p className="text-sm leading-relaxed text-amber-950 dark:text-amber-100"><strong>{selected.full_name}</strong> will become the community admin. You will lose admin access immediately and cannot undo this yourself.</p>
              <label className="flex items-start gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                <input type="checkbox" autoFocus name="confirmed" value="yes" required checked={confirmed} disabled={pending}
                  onChange={(event) => setConfirmed(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-indigo-600" />
                <span>I understand that I will become a regular member and lose admin controls.</span>
              </label>
              <FormError message={state.error} />
              <div className="flex flex-wrap gap-3">
                <button type="button" disabled={pending} onClick={() => {
                  setConfirming(false); setConfirmed(false);
                  requestAnimationFrame(() => continueButton.current?.focus());
                }} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-medium disabled:opacity-50">Keep my admin role</button>
                <button type="submit" disabled={pending || !confirmed} className="rounded-xl bg-amber-800 px-4 py-3 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-50">{pending ? "Transferring..." : "Confirm transfer"}</button>
              </div>
            </div>
          ) : (
            <button ref={continueButton} type="button" disabled={!selected} aria-expanded={false}
              onClick={() => setConfirming(true)} className="rounded-xl border border-amber-300 dark:border-amber-700 px-4 py-3 text-sm font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950 disabled:opacity-50">Review transfer</button>
          )}
        </form>
      )}
    </section>
  );
}
