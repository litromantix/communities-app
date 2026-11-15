"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getRemovalReviewNotice } from "@/app/actions/governance";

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
        const next = await getRemovalReviewNotice();
        if (!disposed) setNotice(next);
      } catch {
        if (!disposed) setNotice((previous) => ({ ...previous, unavailable: true }));
      } finally { pending = false; }
    }
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => { disposed = true; clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  return (
    <span aria-live="polite" className="shrink-0">
      {(notice.count > 0 || notice.unavailable) && (
        <Link href="/admin#removal-reviews" aria-label={notice.unavailable ? "Check moderation queue: notifications unavailable" : `${notice.count} admin-removal reviews pending`}
          className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
          {notice.unavailable ? "!" : notice.count >= 50 ? "50+" : notice.count}
        </Link>
      )}
    </span>
  );
}
