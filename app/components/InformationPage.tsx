import Link from "next/link";

export default function InformationPage({ title, description, children }: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">Bilkent Comms</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
      <div className="mt-8 space-y-6 rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-5 shadow-sm sm:p-8 [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_p]:leading-relaxed [&_p]:text-slate-600 dark:[&_p]:text-slate-300 [&_li]:leading-relaxed [&_li]:text-slate-600 dark:[&_li]:text-slate-300 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_a]:font-medium [&_a]:text-indigo-700 dark:[&_a]:text-indigo-300 [&_a]:underline [&_a]:underline-offset-4">
        {children}
      </div>
      <nav aria-label="Community information" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-indigo-700 dark:text-indigo-300">
        {/* <Link href="/rules" className="py-2 hover:underline">Community rules</Link> */}
        {/* <Link href="/privacy" className="py-2 hover:underline">Privacy</Link> */}
        <Link href="/support" className="py-2 hover:underline">Support &amp; contact</Link>
      </nav>
    </main>
  );
}
