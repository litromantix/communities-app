"use client";

import Link from "next/link";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">Please try again</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">We couldn&apos;t load this page</h1>
      <p className="mt-4 text-slate-600 dark:text-slate-300">There may be a temporary connection problem. Try again in a moment.</p>
      <div className="mt-7 flex flex-wrap gap-3">
        <button onClick={() => retry()} className="rounded-xl bg-indigo-600 px-5 py-3 font-medium text-white hover:bg-indigo-700">Try again</button>
        <Link href="/" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 font-medium text-slate-700 dark:text-slate-200">Go home</Link>
      </div>
    </main>
  );
}
