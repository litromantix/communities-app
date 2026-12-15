"use client";

import { useActionState, useId, useRef } from "react";
import {
  joinCommunity,
  leaveCommunity,
  type MembershipState,
} from "@/app/actions/membership";
import type { CommunityRole } from "@/lib/communities/shared";

export default function MembershipButton({
  communityId,
  communityName,
  role,
}: {
  communityId: string;
  communityName: string;
  role: CommunityRole | null;
}) {
  const confirmation = useRef<HTMLDialogElement>(null);
  const leaveButton = useRef<HTMLButtonElement>(null);
  const headingId = useId();
  const descriptionId = useId();
  const [joinState, join, joining] = useActionState<MembershipState>(
    joinCommunity.bind(null, communityId),
    {},
  );
  const [leaveState, leave, leaving] = useActionState<MembershipState>(
    async () => {
      const result = await leaveCommunity(communityId);
      if (!result.error) confirmation.current?.close();
      return result;
    },
    {},
  );
  const error = role ? undefined : joinState.error;

  return (
    <div className="flex w-full shrink-0 flex-col items-stretch gap-2 sm:w-auto sm:items-end">
      {role === "admin" ? (
        <span className="rounded-xl bg-indigo-50 dark:bg-indigo-950 px-5 py-3 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
          You&apos;re the community admin
        </span>
      ) : role === "member" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl bg-emerald-50 dark:bg-emerald-950 px-5 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            ✓ Joined
          </span>
          <button
            ref={leaveButton}
            type="button"
            onClick={() => confirmation.current?.showModal()}
            disabled={leaving}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-medium text-slate-600 dark:text-slate-300 transition hover:border-red-200 dark:hover:border-red-800 hover:bg-red-50 dark:hover:bg-red-950 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
          >
            Leave
          </button>
          <dialog ref={confirmation} aria-labelledby={headingId} aria-describedby={descriptionId}
            onCancel={event => { if (leaving) event.preventDefault(); }}
            onClose={() => leaveButton.current?.focus()}
            className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 text-left text-slate-900 dark:text-slate-50 shadow-xl backdrop:bg-slate-900/45 sm:p-8">
            <h2 id={headingId} className="break-words text-xl font-bold tracking-tight">Leave {communityName}?</h2>
            <p id={descriptionId} className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">You&apos;ll lose access to member-only announcements and events. Your event attendance and private event notes will be removed.</p>
            <form action={leave} className="mt-6 space-y-3">
              {leaveState.error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{leaveState.error}</p>}
              <div className="flex flex-wrap justify-end gap-3">
                <button type="button" autoFocus disabled={leaving} onClick={() => confirmation.current?.close()} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-950 disabled:opacity-50">Stay in community</button>
                <button type="submit" disabled={leaving} className="rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">{leaving ? "Leaving..." : "Leave community"}</button>
              </div>
            </form>
          </dialog>
        </div>
      ) : (
        <form action={join}>
          <button
            type="submit"
            disabled={joining}
            className="w-full rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {joining ? "Joining…" : "Join community"}
          </button>
        </form>
      )}
      {error && <p role="alert" className="max-w-xs text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
