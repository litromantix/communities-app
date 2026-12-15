import Link from "next/link";
import LogoutButton from "./LogoutButton";
import {pushConfigured} from "@/lib/push/server";
import {PushDeviceSync} from "@/app/notifications/PushControls";
import { getCurrentProfile } from "@/lib/profile";
import { getReviewNotice } from "@/app/actions/governance";
import NavigationLinks from "./NavigationLinks";
import ModerationBadge from "./ModerationBadge";
import NotificationBell from "./NotificationBell";
import SessionSync from "./SessionSync";
import { Suspense } from "react";
import ThemeToggle from "./ThemeToggle";

async function ReviewNotice() {
  const notice = await getReviewNotice();
  return <ModerationBadge key={`${notice.count}-${notice.unavailable}`} initialCount={notice.count} initialUnavailable={notice.unavailable} />;
}

export default async function Navbar() {
  const profile = await getCurrentProfile();
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl">
      {profile&&<SessionSync key={profile.id} userId={profile.id}/>}
      {profile&&pushConfigured()&&<PushDeviceSync key={`push-${profile.id}`}/>}
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-x-8">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 py-4" aria-label="Bilkent Comms home">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm shadow-indigo-200 dark:shadow-black/20">B<span className="text-indigo-200">.</span></span>
          <span className="truncate text-sm font-bold tracking-tight sm:text-lg">Bilkent Comms</span>
        </Link>
        <div className="col-span-2 row-start-2 border-t border-slate-100 dark:border-slate-800 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:border-0">
          <div className="flex min-w-0 items-center gap-1">
            <NavigationLinks isAdmin={profile?.is_platform_admin ?? false} />
            {profile?.is_platform_admin && <Suspense fallback={null}><ReviewNotice /></Suspense>}
          </div>
        </div>
        <div className="col-start-2 row-start-1 flex items-center gap-1 text-sm sm:gap-3 lg:col-start-3">
          <ThemeToggle />
          {profile ? (
            <>
              <NotificationBell key={profile.id}/>
              <Link href="/profile" aria-label="Your profile" className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-slate-100 dark:hover:bg-slate-800">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900 font-semibold text-indigo-700 dark:text-indigo-300">{profile.full_name.charAt(0).toUpperCase()}</span>
                <span className="hidden max-w-28 truncate font-medium lg:inline">{profile.full_name.split(" ")[0]}</span>
              </Link>
              <LogoutButton/>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-xl px-2 py-3 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Log in</Link>
              <Link href="/signup" className="rounded-xl bg-slate-900 dark:bg-indigo-600 px-3 py-2.5 font-medium text-white transition hover:bg-slate-700 dark:hover:bg-indigo-700 sm:px-4">Sign up</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
