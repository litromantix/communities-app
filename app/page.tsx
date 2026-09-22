import CommunityCard from "./components/CommunityCard";

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <nav className="flex items-center justify-between border-b bg-white px-8 py-5">
        <h1 className="text-2xl font-bold text-black">Communities</h1>

        <div className="flex gap-6 text-sm">
          <button>Explore</button>
          <button>Sign in</button>
        </div>
      </nav>

      {/* Hero */}
      <section className="mx-auto max-w-5xl px-6 py-20 text-center">
        <h2 className="text-5xl font-bold tracking-tight">
          Find your community
        </h2>

        <p className="mt-4 text-lg text-gray-500">
          Discover people who share your interests.
        </p>

        {/* Search */}
        <div className="mx-auto mt-8 max-w-2xl">
          <input
            type="text"
            placeholder="Search communities..."
            className="w-full rounded-xl border bg-white px-5 py-4 shadow-sm outline-none focus:ring-2 focus:ring-black"
          />
        </div>

        {/* Location */}
        <div className="mt-5 flex justify-center gap-3">
          <button className="rounded-full bg-black px-5 py-2 text-sm text-white">
            Worldwide
          </button>

          <button className="rounded-full border bg-white px-5 py-2 text-sm">
            Local
          </button>
        </div>
      </section>

      {/* Communities */}
      <section className="mx-auto max-w-6xl px-6 pb-16">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-2xl font-bold">Popular communities</h3>
          <button className="text-sm text-gray-500">View all →</button>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <CommunityCard
            emoji="🎮"
            name="Gaming"
            members="12.4k members"
            location="Worldwide"
          />

          <CommunityCard
            emoji="💻"
            name="Developers"
            members="8.2k members"
            location="Worldwide"
          />

          <CommunityCard
            emoji="📚"
            name="Students"
            members="5.7k members"
            location="Worldwide"
          />
        </div>
      </section>

      {/* Local communities */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <h3 className="mb-5 text-2xl font-bold">
          Communities near you
        </h3>

        <div className="grid gap-5 md:grid-cols-3">
          <CommunityCard
            emoji="☕"
            name="Coffee Lovers"
            members="1.2k members"
            location="Ankara"
          />

          <CommunityCard
            emoji="🏃"
            name="Ankara Runners"
            members="840 members"
            location="Ankara"
          />

          <CommunityCard
            emoji="🎸"
            name="Musicians"
            members="620 members"
            location="Ankara"
          />
        </div>
      </section>
    </main>
  );
}
