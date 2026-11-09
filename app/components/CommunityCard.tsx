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
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-100/50"
    >
      <div className={`relative h-24 shrink-0 bg-gradient-to-br ${gradientFor(community.color)}`}>
        <div className="absolute -bottom-7 left-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-3xl shadow-md ring-4 ring-white">
          {community.icon}
        </div>
      </div>

      <div className="flex flex-1 flex-col px-5 pb-5 pt-10">
        <div className="flex flex-col items-start gap-2">
          <h3 className="text-lg font-semibold leading-snug tracking-tight transition group-hover:text-indigo-700">{community.name}</h3>
          {categoryName && (
            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {categoryName}
            </span>
          )}
        </div>

        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600">
          {community.description}
        </p>

        <div className="flex-1 min-h-5" />
        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <span className="text-sm text-slate-500">
            <span className="font-semibold text-slate-900">
              {community.member_count.toLocaleString("en-US")}
            </span>{" "}
            {community.member_count === 1 ? "member" : "members"}
          </span>
          <span className="text-sm font-semibold text-indigo-600">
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
    <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
      <span aria-hidden="true" className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-2xl text-indigo-500">✧</span>
      <p className="text-lg font-semibold text-slate-900">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
    </div>
  );
}
