import Link from "next/link";
import ThemeToggle from "./ThemeToggle";

export default function NavbarLoading() {
  return (
    <header aria-busy="true" className="sticky top-0 z-50 border-b border-slate-200/80 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label="Bilkent Comms home">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">B<span className="text-indigo-200">.</span></span>
          <span className="truncate text-sm font-bold tracking-tight sm:text-lg">Bilkent Comms</span>
        </Link>
        <div className="flex items-center gap-2"><ThemeToggle /><span aria-hidden="true" className="h-9 w-20 rounded-xl bg-slate-100 dark:bg-slate-800 motion-safe:animate-pulse" /></div>
      </div>
      <div aria-hidden="true" className="h-[59px] border-t border-slate-100 dark:border-slate-800 lg:hidden" />
    </header>
  );
}
