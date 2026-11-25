import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { reviewCommunity } from "@/app/actions/communities";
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
      <span className="inline-flex rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">Platform admin</span>
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Platform moderation</h1>
      <p className="mt-1 text-slate-500">
        {pending.length} waiting for review. Approved communities become visible to
        everyone, and the creator becomes their community admin.
      </p>

      <div className="mt-8 space-y-4">
        <h2 className="text-2xl font-bold tracking-tight">Community requests</h2>
        {pending.length === 0 && <EmptyState title="All caught up">No pending requests.</EmptyState>}

        {pending.map((c) => (
          <article key={c.id} className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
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
                <p className="text-sm text-slate-500">
                  {categoryNames[c.category] ?? c.category} · requested by{" "}
                  {c.creator?.full_name ?? "unknown"} on{" "}
                  {new Date(c.created_at).toLocaleDateString("en-GB")}
                </p>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {c.description}
                </p>
                {c.tags.length > 0 && (
                  <p className="mt-2 text-sm text-slate-500">
                    {c.tags.map((t) => `#${t}`).join("  ")}
                  </p>
                )}
              </div>
            </div>

            <form
              action={reviewCommunity}
              className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row"
            >
              <input type="hidden" name="communityId" value={c.id} />
              <label className="min-w-0 flex-1 text-sm font-medium text-slate-700">
                Review note <span className="font-normal text-slate-500">(optional)</span>
                <input
                  name="reason"
                  placeholder="Reason (shown to the creator if rejected)"
                  maxLength={300}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15"
                />
              </label>
              <div className="flex items-end gap-2">
                <button
                  name="decision"
                  value="reject"
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-red-600 transition hover:bg-red-50"
                >
                  Reject
                </button>
                <button
                  name="decision"
                  value="approve"
                  className="rounded-xl bg-emerald-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-emerald-700"
                >
                  Approve
                </button>
              </div>
            </form>
          </article>
        ))}
      </div>
      <CommunityModeration params={params} />
      <RemovalReviews />
    </main>
  );
}
