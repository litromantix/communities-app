import Link from "next/link";
import { CommunityGrid, EmptyState } from "./components/CommunityCard";
import SearchBar from "./components/SearchBar";
import PlatformGuide from "./components/PlatformGuide";
import {
  getCategories,
  getPopularCommunities,
  getRecentCommunities,
} from "@/lib/communities";

export default async function Home() {
  const [categories, popular, recent] = await Promise.all([
    getCategories(),
    getPopularCommunities(),
    getRecentCommunities(),
  ]);
  const categoryNames = Object.fromEntries(categories.map((c) => [c.slug, c.name]));

  return (
    <main className="flex-1">
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(99,102,241,0.18),transparent_70%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 right-[-10%] -z-10 h-80 w-80 rounded-full bg-fuchsia-300/30 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute left-[-10%] top-32 -z-10 h-72 w-72 rounded-full bg-sky-300/30 blur-3xl"
        />

        <div className="mx-auto max-w-4xl px-4 pb-12 pt-12 text-center sm:px-6 sm:pb-16 sm:pt-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 dark:border-indigo-800 bg-white/70 dark:bg-slate-900/70 px-3 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            Exclusively for Bilkent students
          </span>

          <h1 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight text-slate-900 dark:text-slate-50 sm:text-6xl">
            Find your people
            <br />
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-500 bg-clip-text text-transparent">
              on campus
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-slate-500 dark:text-slate-400">
            Join communities built around what you love, from clubs and hobbies
            to Friday football and late-night chess.
          </p>

          <a href="#how-it-works" className="mt-4 inline-block rounded-lg py-2 text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200 hover:underline">New here? See how it works <span aria-hidden="true">&darr;</span></a>

          <div className="mx-auto mt-10 max-w-2xl">
            <SearchBar />
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {categories.map((c) => (
              <Link
                key={c.slug}
                href={`/communities?category=${c.slug}`}
                className="rounded-full border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 backdrop-blur transition hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-700 dark:hover:text-indigo-300"
              >
                <span className="mr-1.5">{c.emoji}</span>
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Popular */}
      <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Popular at Bilkent</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              The communities with the most members.
            </p>
          </div>
          <Link
            href="/communities"
            className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300"
          >
            View all →
          </Link>
        </div>

        {popular.length > 0 ? (
          <CommunityGrid communities={popular} categoryNames={categoryNames} />
        ) : (
          <EmptyState title="No communities yet">
            Be the first to start one.
          </EmptyState>
        )}
      </section>

      {/* Recent */}
      {recent.length > 3 && (
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16">
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight">Recently created</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">New on campus. Get in early.</p>
          </div>
          <CommunityGrid communities={recent} categoryNames={categoryNames} />
        </section>
      )}

      <PlatformGuide />

      {/* Create CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-slate-900 px-8 py-12 sm:px-12">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-indigo-500/40 blur-3xl"
          />
          <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white">
                Can&apos;t find your community?
              </h2>
              <p className="mt-2 max-w-md text-slate-300">
                Start one. Once it&apos;s approved, other Bilkent students can
                discover it and join.
              </p>
            </div>
            <Link
              href="/communities/new"
              className="shrink-0 rounded-xl bg-white dark:bg-indigo-600 px-5 py-3 text-sm font-semibold text-slate-900 dark:text-white transition hover:bg-slate-100 dark:hover:bg-indigo-700"
            >
              Create a community
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
