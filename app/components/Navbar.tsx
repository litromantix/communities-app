import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { getCurrentProfile } from "@/lib/profile";

export default async function Navbar() {
  const profile = await getCurrentProfile();

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/70 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-fuchsia-500 text-sm font-bold text-white">
            B
          </span>
          <span className="text-lg font-semibold tracking-tight">Bilkent Comms</span>
        </Link>

        <div className="flex items-center gap-1 text-sm sm:gap-2">
          <Link
            href="/communities"
            className="hidden rounded-lg px-3 py-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:block"
          >
            Explore
          </Link>
          {profile ? (
            <>
              {profile.is_platform_admin && (
                <Link
                  href="/admin"
                  className="rounded-lg px-3 py-2 font-medium text-indigo-600 transition hover:bg-indigo-50"
                >
                  Admin
                </Link>
              )}
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-slate-100"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  {profile.full_name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden font-medium sm:inline">{profile.full_name}</span>
              </Link>
              <form action={logout}>
                <button
                  type="submit"
                  className="rounded-lg px-3 py-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  Log out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-slate-900 px-4 py-2 font-medium text-white transition hover:bg-slate-700"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
