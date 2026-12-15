import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CommunityReviewForm from "./CommunityReviewForm";
import CommunityModeration from "./CommunityModeration";
import RemovalReviews from "./RemovalReviews";
import { EmptyState } from "@/app/components/CommunityCard";
import { getCategories, getPendingCommunities, gradientFor } from "@/lib/communities";
import { getCurrentProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Admin · Bilkent Comms" };

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const profile = await getCurrentProfile();
  // Hide the page entirely from non-admins. The database enforces this too.
  if (!profile?.is_platform_admin) notFound();

  const params = await searchParams;
  const [pending, categories] = await Promise.all([
    getPendingCommunities(),
    getCategories(),
  ]);
  const categoryNames = Object.fromEntries(categories.map((c) => [c.slug, c.name]));

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <span className="inline-flex rounded-full border border-indigo-100 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">Platform admin</span>
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Platform moderation</h1>
      <p className="mt-1 text-slate-500 dark:text-slate-400">
        {pending.length} waiting for review. Approved communities become visible to
        everyone, and the creator becomes their community admin.
      </p>

      <div className="mt-8 space-y-4">
        <h2 className="text-2xl font-bold tracking-tight">Community requests</h2>
        {pending.length === 0 && <EmptyState title="All caught up">No pending requests.</EmptyState>}

        {pending.map((c) => (
          <article key={c.id} className="rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-5 shadow-sm sm:p-7">
            <div className="flex items-start gap-4">
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-2xl ${gradientFor(c.color)}`}
              >
                {c.icon}
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/communities/${c.id}`}
                  className="break-words text-lg font-semibold tracking-tight hover:underline"
                >
                  {c.name}
                </Link>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {categoryNames[c.category] ?? c.category} · requested by{" "}
                  {c.creator?.full_name ?? "unknown"} on{" "}
                  {new Date(c.created_at).toLocaleDateString("en-GB")}
                </p>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {c.description}
                </p>
                {c.tags.length > 0 && (
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                    {c.tags.map((t) => `#${t}`).join("  ")}
                  </p>
                )}
              </div>
            </div>

            <CommunityReviewForm communityId={c.id} />
          </article>
        ))}
      </div>
      <CommunityModeration params={params} />
      <RemovalReviews />
    </main>
  );
}
