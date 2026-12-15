import { getMembers } from "@/lib/communities";

export default async function CommunityMembers({ communityId, viewerId }: { communityId: string; viewerId?: string }) {
  const members = await getMembers(communityId);
  return (
    <section className="min-w-0 rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-6 sm:p-8">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        Members · {members.length}
      </h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        {members.map((m) =>
          m.profile ? (
            <li key={m.profile.id} className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900 font-semibold text-indigo-700 dark:text-indigo-300">
                {m.profile.full_name.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="truncate font-medium">{m.profile.full_name}</span>
                  {m.role === "admin" && (
                    <span className="rounded-full bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                      Admin
                    </span>
                  )}
                  {m.profile.id === viewerId && (
                    <span className="text-xs text-slate-400">(you)</span>
                  )}
                </span>
                {m.profile.department && (
                  <span className="block truncate text-sm text-slate-500 dark:text-slate-400">
                    {m.profile.department}
                  </span>
                )}
              </span>
            </li>
          ) : null,
        )}
      </ul>
    </section>
  );
}
