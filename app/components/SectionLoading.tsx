export default function SectionLoading({ label }: { label: string }) {
  return <section aria-busy="true" aria-label={label} className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-slate-700/80 dark:bg-slate-900 sm:p-8">
    <p role="status" className="text-sm text-slate-500 dark:text-slate-400">Loading {label.toLowerCase()}...</p>
    <div aria-hidden="true" className="mt-5 space-y-4 motion-safe:animate-pulse">
      <div className="h-5 w-2/3 rounded-lg bg-slate-200 dark:bg-slate-700" />
      <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800" />
    </div>
  </section>;
}
