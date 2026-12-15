import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">Page unavailable</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">We couldn&apos;t find this page</h1>
      <p className="mt-4 text-slate-600 dark:text-slate-300">The link may have changed, or this page may not be available to your account.</p>
      <Link href="/" className="mt-7 self-start rounded-xl bg-indigo-600 px-5 py-3 font-medium text-white hover:bg-indigo-700">Go home</Link>
    </main>
  );
}
