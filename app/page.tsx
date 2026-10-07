import Link from "next/link";
import CommunityCard from "./components/CommunityCard";

// Placeholder content until communities are loaded from the database.
const CATEGORIES = [
  { emoji: "🎨", name: "Interests" },
  { emoji: "⚽", name: "Sports & Activities" },
  { emoji: "📚", name: "Academic" },
  { emoji: "🏛️", name: "Clubs & Societies" },
  { emoji: "🌍", name: "Exchange & Erasmus" },
  { emoji: "🎮", name: "Gaming" },
];

const POPULAR = [
  {
    emoji: "💻",
    name: "Bilkent Developers",
    description: "Hackathons, side projects and late-night debugging sessions in the library.",
    category: "Academic",
    members: 842,
    gradient: "from-indigo-500 to-sky-400",
  },
  {
    emoji: "⚽",
    name: "Friday Football",
    description: "Weekly matches at the sports center. All skill levels welcome.",
    category: "Sports",
    members: 316,
    gradient: "from-emerald-500 to-teal-400",
  },
  {
    emoji: "🎌",
    name: "Anime Club",
    description: "Seasonal watch parties, recommendations and endless debates.",
    category: "Interests",
    members: 527,
    gradient: "from-rose-500 to-orange-400",
  },
  {
    emoji: "♟️",
    name: "Chess Meetup",
    description: "Casual games, blitz tournaments and opening theory over çay.",
    category: "Activities",
    members: 189,
    gradient: "from-slate-700 to-slate-500",
  },
  {
    emoji: "📷",
    name: "Campus Photography",
    description: "Photo walks around campus and Ankara, plus editing tips.",
    category: "Interests",
    members: 274,
    gradient: "from-amber-500 to-yellow-400",
  },
  {
    emoji: "🌍",
    name: "Erasmus @ Bilkent",
    description: "For exchange students and anyone planning a semester abroad.",
    category: "Exchange",
    members: 401,
    gradient: "from-violet-500 to-fuchsia-400",
  },
];

export default function Home() {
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

        <div className="mx-auto max-w-4xl px-6 pb-16 pt-20 text-center sm:pt-28">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/70 px-3 py-1 text-xs font-medium text-indigo-700 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            Exclusively for Bilkent students
          </span>

          <h1 className="mt-6 text-5xl font-bold tracking-tight text-slate-900 sm:text-6xl">
            Find your people
            <br />
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-500 bg-clip-text text-transparent">
              on campus
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-slate-500">
            Join communities built around what you love, from clubs and courses
            to Friday football and late-night chess.
          </p>

          <div className="mx-auto mt-10 max-w-2xl">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2 pl-5 shadow-lg shadow-indigo-100/50 focus-within:ring-2 focus-within:ring-indigo-500">
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0 text-slate-400"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                placeholder="Search communities, clubs, courses…"
                className="w-full bg-transparent py-2 text-base outline-none placeholder:text-slate-400"
              />
              <button className="shrink-0 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700">
                Search
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.name}
                className="rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-sm text-slate-700 backdrop-blur transition hover:border-indigo-300 hover:text-indigo-700"
              >
                <span className="mr-1.5">{c.emoji}</span>
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Popular */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Popular at Bilkent</h2>
            <p className="mt-1 text-sm text-slate-500">
              The most active communities on campus right now.
            </p>
          </div>
          <button className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
            View all →
          </button>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR.map((c) => (
            <CommunityCard key={c.name} {...c} />
          ))}
        </div>
      </section>

      {/* Create CTA */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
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
              href="/signup"
              className="shrink-0 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
            >
              Create a community
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
