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
      className="group block overflow-hidden rounded-3xl border border-slate-200/80 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-200/60"
    >
      <div className={`relative h-24 bg-gradient-to-br ${gradientFor(community.color)}`}>
        <div className="absolute -bottom-7 left-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-3xl shadow-md ring-4 ring-white">
          {community.icon}
        </div>
      </div>

      <div className="px-5 pb-5 pt-10">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold tracking-tight">{community.name}</h3>
          {categoryName && (
            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {categoryName}
            </span>
          )}
        </div>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-500">
          {community.description}
        </p>

        <div className="mt-5 flex items-center justify-between">
          <span className="text-sm text-slate-500">
            <span className="font-semibold text-slate-900">
              {community.member_count.toLocaleString("en-US")}
            </span>{" "}
            {community.member_count === 1 ? "member" : "members"}
          </span>
          <span className="text-sm font-medium text-indigo-600 opacity-0 transition group-hover:opacity-100">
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
    <div className="rounded-3xl border border-dashed border-slate-300 bg-white/60 px-6 py-14 text-center">
      <p className="font-semibold text-slate-900">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
    </div>
  );
}
