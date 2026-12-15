import type { Metadata } from "next";
import Link from "next/link";
import { getCategories } from "@/lib/communities";
import CreateCommunityForm from "./CreateCommunityForm";

export const metadata: Metadata = { title: "Create a community · Bilkent Comms" };

export default async function NewCommunityPage() {
  const categories = await getCategories();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/communities" className="text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400">← Back to explore</Link>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28">
          <span className="text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">Bring people together</span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Create a community</h1>
          <p className="mt-4 leading-relaxed text-slate-500 dark:text-slate-400">
            Tell students what your community is about. A platform admin reviews
            each request before it becomes visible. Once approved, you&apos;ll be its
            community admin.
          </p>

          <ol className="mt-8 hidden space-y-5 lg:block border-t border-slate-200 dark:border-slate-700 pt-6 text-sm">
            {[
              ["Make it yours", "Pick a name, category, and a look that feels like your community."],
              ["Send for review", "We review each request before it appears in Explore."],
              ["Welcome your people", "Once approved, students can discover and join your community."],
            ].map(([title, description], index) => (
              <li key={title} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900 text-xs font-bold text-indigo-700 dark:text-indigo-300">{index + 1}</span>
                <div><p className="font-semibold text-slate-800 dark:text-slate-100">{title}</p><p className="mt-1 leading-relaxed text-slate-500 dark:text-slate-400">{description}</p></div>
              </li>
            ))}
          </ol>
        </div>
        <div className="min-w-0 rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-6 shadow-sm sm:p-8">
          <CreateCommunityForm categories={categories} />
        </div>
      </div>
    </main>
  );
}
