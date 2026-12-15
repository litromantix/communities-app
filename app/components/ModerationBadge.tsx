"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getReviewNotice } from "@/lib/notices/client";

export default function ModerationBadge({ initialCount, initialUnavailable }: {
  initialCount: number;
  initialUnavailable: boolean;
}) {
  const [notice, setNotice] = useState({ count: initialCount, unavailable: initialUnavailable });
  useEffect(() => {
    let disposed = false;
    let pending = false;
    async function refresh() {
      if (pending || document.visibilityState !== "visible") return;
      pending = true;
      try {
        const next = await getReviewNotice();
        if (!disposed) setNotice(next);
      } catch {
        if (!disposed) setNotice((previous) => ({ ...previous, unavailable: true }));
      } finally { pending = false; }
    }
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    // The server just supplied a fresh count; subsequent focus/timer checks
    // keep the persistent layout current without repeating the initial read.
    return () => { disposed = true; clearInterval(timer); document.removeEventListener("visibilitychange", refresh); window.removeEventListener("focus", refresh); };
  }, []);
  return (
    <span aria-live="polite" className="shrink-0">
      {(notice.count > 0 || notice.unavailable) && (
        <Link href="/admin" aria-label={notice.unavailable ? "Review requests: notification count may be incomplete" : `${notice.count >= 50 ? "At least " : ""}${notice.count} review requests pending`}
          title={notice.unavailable ? "Could not check all requests. Open platform moderation to refresh." : "Pending community requests and admin-removal reviews"}
          className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-full px-2.5 py-1 text-xs font-bold ${notice.unavailable ? "bg-amber-100 dark:bg-amber-900 text-amber-900 dark:text-amber-200" : "bg-red-600 text-white"}`}>
          {notice.count > 0 ? notice.count >= 50 ? "50+" : notice.count : "!"}
        </Link>
      )}
    </span>
  );
}
