"use client";

import { useActionState } from "react";
import {
  joinCommunity,
  leaveCommunity,
  type MembershipState,
} from "@/app/actions/membership";
import type { CommunityRole } from "@/lib/communities/shared";

export default function MembershipButton({
  communityId,
  role,
}: {
  communityId: string;
  role: CommunityRole | null;
}) {
  const [joinState, join, joining] = useActionState<MembershipState>(
    joinCommunity.bind(null, communityId),
    {},
  );
  const [leaveState, leave, leaving] = useActionState<MembershipState>(
    leaveCommunity.bind(null, communityId),
    {},
  );
  const error = role ? leaveState.error : joinState.error;

  return (
    <div className="flex w-full shrink-0 flex-col items-stretch gap-2 sm:w-auto sm:items-end">
      {role === "admin" ? (
        <span className="rounded-xl bg-indigo-50 px-5 py-3 text-sm font-semibold text-indigo-700">
          You&apos;re the community admin
        </span>
      ) : role === "member" ? (
        <form action={leave} className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-700">
            ✓ Joined
          </span>
          <button
            type="submit"
            disabled={leaving}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            {leaving ? "Leaving…" : "Leave"}
          </button>
        </form>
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
      {error && <p role="alert" className="max-w-xs text-sm text-red-600">{error}</p>}
    </div>
  );
}
