export default function Loading() {
  return (
    <main aria-busy="true" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <p role="status" className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading page...</p>
      <div aria-hidden="true" className="mt-6 space-y-6 motion-safe:animate-pulse">
        <div className="h-9 w-2/3 max-w-sm rounded-xl bg-slate-200 dark:bg-slate-700" />
        <div className="h-4 w-3/4 max-w-lg rounded-lg bg-slate-100 dark:bg-slate-800" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map(id => <div key={id} className="h-48 rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />)}
        </div>
      </div>
    </main>
  );
}
