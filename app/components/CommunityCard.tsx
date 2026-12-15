import Link from "next/link";
import { gradientFor, type Community } from "@/lib/communities";

type CommunityCardProps = {
  community: Community;
  categoryName?: string;
};

export default function CommunityCard({ community, categoryName }: CommunityCardProps) {
  return (
    <Link
      href={`/communities/${community.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-indigo-200 dark:hover:border-indigo-800 hover:shadow-lg hover:shadow-indigo-100/50 dark:hover:shadow-black/20"
    >
      <div className={`relative h-24 shrink-0 bg-gradient-to-br ${gradientFor(community.color)}`}>
        <div className="absolute -bottom-7 left-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white dark:bg-slate-900 text-3xl shadow-md ring-4 ring-white dark:ring-slate-900">
          {community.icon}
        </div>
      </div>

      <div className="flex flex-1 flex-col px-5 pb-5 pt-10">
        <div className="flex flex-col items-start gap-2">
          <h3 className="text-lg font-semibold leading-snug tracking-tight transition group-hover:text-indigo-700 dark:group-hover:text-indigo-300">{community.name}</h3>
          {categoryName && (
            <span className="shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              {categoryName}
            </span>
          )}
        </div>

        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {community.description}
        </p>

        <div className="flex-1 min-h-5" />
        <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-slate-50">
              {community.member_count.toLocaleString("en-US")}
            </span>{" "}
            {community.member_count === 1 ? "member" : "members"}
          </span>
          <span className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            View →
          </span>
        </div>
      </div>
    </Link>
  );
}

// Grid of community cards, with category names resolved from their slugs.
export function CommunityGrid({
  communities,
  categoryNames,
}: {
  communities: Community[];
  categoryNames: Record<string, string>;
}) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {communities.map((c) => (
        <CommunityCard key={c.id} community={c} categoryName={categoryNames[c.category]} />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-6 py-16 text-center">
      <span aria-hidden="true" className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-2xl text-indigo-500 dark:text-indigo-400">✧</span>
      <p className="text-lg font-semibold text-slate-900 dark:text-slate-50">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-500 dark:text-slate-400">{children}</div>}
    </div>
  );
}
