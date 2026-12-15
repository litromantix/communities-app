import Link from "next/link";
import { getCategories, getPopularCommunities, getRecentCommunities } from "@/lib/communities";
import { CommunityGrid, EmptyState } from "./CommunityCard";

export default async function HomeCommunities({ recent = false }: { recent?: boolean }) {
  const [categories, communities] = await Promise.all([
    getCategories(), recent ? getRecentCommunities() : getPopularCommunities(),
  ]);
  if (recent && communities.length <= 3) return null;
  const categoryNames = Object.fromEntries(categories.map(category => [category.slug, category.name]));
  return <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{recent ? "Recently created" : "Popular at Bilkent"}</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {recent ? "New on campus. Get in early." : "The communities with the most members."}
        </p>
      </div>
      {!recent && <Link href="/communities" className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300">View all &rarr;</Link>}
    </div>
    {communities.length ? <CommunityGrid communities={communities} categoryNames={categoryNames} />
      : <EmptyState title="No communities yet">Be the first to start one.</EmptyState>}
  </section>;
}
