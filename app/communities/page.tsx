import type { Metadata } from "next";
import Link from "next/link";
import { CommunityGrid, EmptyState } from "@/app/components/CommunityCard";
import SearchBar from "@/app/components/SearchBar";
import { getCategories, searchCommunities } from "@/lib/communities";

export const metadata: Metadata = { title: "Explore communities · Bilkent Comms" };

export default async function CommunitiesPage({
  searchParams,
}: PageProps<"/communities">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const category = typeof params.category === "string" ? params.category : null;

  const [categories, communities] = await Promise.all([
    getCategories(),
    searchCommunities(q, category),
  ]);
  const categoryNames = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  const activeCategory = categories.find((c) => c.slug === category);

  // Keeps the search query when switching category.
  const categoryHref = (slug?: string) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (slug) sp.set("category", slug);
    const s = sp.toString();
    return s ? `/communities?${s}` : "/communities";
  };

  const chip = (active: boolean) =>
    `shrink-0 whitespace-nowrap rounded-xl border px-4 py-2.5 text-sm font-medium transition ${active
      ? "border-indigo-600 bg-indigo-600 text-white"
      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-700 dark:hover:text-indigo-300"
    }`;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl tracking-tight">Explore communities</h1>
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            Find your people among Bilkent&apos;s communities.
          </p>
        </div>
        <Link
          href="/communities/new"
          className="self-start rounded-xl bg-slate-900 dark:bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 dark:hover:bg-indigo-700 sm:self-auto"
        >
          + Create community
        </Link>
      </div>

      <div className="mt-8 rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white/70 dark:bg-slate-900/70 p-3 sm:p-5">
        <div>
          <SearchBar defaultValue={q} category={category ?? undefined} />
        </div>

        <nav aria-label="Filter by category" className="mt-4 flex gap-2 overflow-x-auto pb-2 sm:flex-wrap">
          <Link href={categoryHref()} aria-current={!category ? "true" : undefined} className={chip(!category)}>
            All
          </Link>
          {categories.map((c) => (
            <Link key={c.slug} href={categoryHref(c.slug)} aria-current={c.slug === category ? "true" : undefined} className={chip(c.slug === category)}>
              <span className="mr-1.5">{c.emoji}</span>
              {c.name}
            </Link>
          ))}
        </nav>
      </div>

      <p className="mb-5 mt-8 text-sm text-slate-500 dark:text-slate-400">
        {communities.length} {communities.length === 1 ? "community" : "communities"}
        {q && (
          <>
            {" "}matching <span className="font-medium text-slate-900 dark:text-slate-50">&ldquo;{q}&rdquo;</span>
          </>
        )}
        {activeCategory && (
          <>
            {" "}in <span className="font-medium text-slate-900 dark:text-slate-50">{activeCategory.name}</span>
          </>
        )}
      </p>

      {communities.length > 0 ? (
        <CommunityGrid communities={communities} categoryNames={categoryNames} />
      ) : (
        <EmptyState title="No communities found">
          Try a different search, or{" "}
          <Link href="/communities/new" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
            start your own
          </Link>
          .
        </EmptyState>
      )}
    </main>
  );
}
