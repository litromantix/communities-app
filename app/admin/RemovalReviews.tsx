import Link from "next/link";
import { getAdminRemovalReviews } from "@/lib/governance";
import ReviewRemovalForm from "./ReviewRemovalForm";

export default async function RemovalReviews() {
  const { reviews, error } = await getAdminRemovalReviews();
  return (
    <section id="removal-reviews" className="mt-10 border-t border-slate-200 dark:border-slate-700 pt-8">
      <h2 className="text-2xl font-bold tracking-tight">Community admin removal reviews</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">A community majority requested removal. You decide whether the member stays. A current admin must have a replacement before removal.</p>
      {error ? <p role="alert" className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950 p-4 text-sm text-amber-800 dark:text-amber-200">{error}</p> : !reviews.length ? <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No admin-removal requests awaiting your decision.</p> : (
        <div className="mt-5 space-y-5">{reviews.map((review) => (
          <article key={review.id} className="rounded-3xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 p-5 sm:p-7">
            <Link href={`/communities/${review.community_id}`} className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{review.community_name}</Link>
            <h3 className="mt-2 text-xl font-semibold">Removal request: {review.target_name}</h3>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{review.yes_count} of {review.eligible_count} eligible voters supported removal.</p>
            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700 dark:text-slate-200">{review.reason}</p>
            {review.response && <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-slate-50 dark:bg-slate-950 p-4 text-sm text-slate-600 dark:text-slate-300"><strong>Affected member&apos;s response:</strong> {review.response}</p>}
            <ReviewRemovalForm review={review} />
          </article>
        ))}{reviews.length === 50 && <p className="text-xs text-slate-500 dark:text-slate-400">Showing the oldest 50 pending requests. More will appear as these are resolved.</p>}</div>
      )}
    </section>
  );
}
