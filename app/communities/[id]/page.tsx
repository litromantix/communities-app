import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategories, getCommunity, gradientFor } from "@/lib/communities";
import { getCurrentProfile } from "@/lib/profile";

export async function generateMetadata({
  params,
}: PageProps<"/communities/[id]">): Promise<Metadata> {
  const community = await getCommunity((await params).id);
  return { title: `${community?.name ?? "Community"} · Bilkent Comms` };
}

const STATUS_BANNERS = {
  pending: {
    className: "border-amber-200 bg-amber-50 text-amber-800",
    text: "Waiting for approval. Only you and platform admins can see this community until it's approved.",
  },
  rejected: {
    className: "border-red-200 bg-red-50 text-red-800",
    text: "This request was not approved.",
  },
  suspended: {
    className: "border-slate-300 bg-slate-100 text-slate-700",
    text: "This community has been suspended by platform admins.",
  },
};

export default async function CommunityPage({ params }: PageProps<"/communities/[id]">) {
  const { id } = await params;
  const [community, categories, profile] = await Promise.all([
    getCommunity(id),
    getCategories(),
    getCurrentProfile(),
  ]);
  if (!community) notFound();

  const category = categories.find((c) => c.slug === community.category);
  const banner = community.status !== "approved" ? STATUS_BANNERS[community.status] : null;
  const isCreator = profile?.id === community.created_by;
  const created = new Date(community.created_at).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <main className="flex-1">
      <div className={`h-40 bg-gradient-to-br sm:h-52 ${gradientFor(community.color)}`} />

      <div className="mx-auto max-w-4xl px-6 pb-20">
        <div className="-mt-12 flex h-24 w-24 items-center justify-center rounded-3xl bg-white text-5xl shadow-lg ring-4 ring-white">
          {community.icon}
        </div>

        {banner && (
          <div className={`mt-6 rounded-2xl border px-4 py-3 text-sm ${banner.className}`}>
            {banner.text}
            {community.status === "rejected" && community.rejection_reason && (
              <> Reason: {community.rejection_reason}</>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">{community.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500">
              {category && (
                <Link
                  href={`/communities?category=${category.slug}`}
                  className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700 hover:bg-slate-200"
                >
                  {category.emoji} {category.name}
                </Link>
              )}
              <span>
                <span className="font-semibold text-slate-900">
                  {community.member_count.toLocaleString("en-US")}
                </span>{" "}
                {community.member_count === 1 ? "member" : "members"}
              </span>
              <span>Created {created}</span>
              {community.creator && (
                <span>
                  by <span className="font-medium text-slate-900">{community.creator.full_name}</span>
                  {isCreator && " (you)"}
                </span>
              )}
            </div>
          </div>

          {community.status === "approved" && (
            // Joining arrives with the membership feature.
            <button
              disabled
              title="Coming soon"
              className="shrink-0 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white opacity-60"
            >
              Join community
            </button>
          )}
        </div>

        <section className="mt-10 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">About</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-700">
            {community.description}
          </p>

          {community.tags.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {community.tags.map((tag) => (
                <Link
                  key={tag}
                  href={`/communities?q=${encodeURIComponent(tag)}`}
                  className="rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
