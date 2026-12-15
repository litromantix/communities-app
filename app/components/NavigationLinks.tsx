"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavigationLinks({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const links = [
    { href: "/communities", label: "Explore" },
    { href: "/courses", label: "Courses" },
    { href: "/communities/new", label: "Create community" },
    ...(isAdmin ? [{ href: "/admin", label: "Review requests" }] : []),
  ];

  return (
    <nav aria-label="Main navigation" className="flex min-w-0 gap-1 overflow-x-auto py-2 lg:py-0">
      {links.map(({ href, label }) => {
        const active = href === "/communities"
          ? pathname.startsWith("/communities") && pathname !== "/communities/new"
          : pathname === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-xl px-3 py-2.5 text-sm font-medium transition ${active ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-50"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
