import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getCategories,
  getCommunity,
  getMembers,
  getMyRole,
  gradientFor,
} from "@/lib/communities";
import { getCurrentProfile } from "@/lib/profile";
import MembershipButton from "./MembershipButton";
import Announcements from "./Announcements";
import Events from "./Events";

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
    text: "This community has been suspended by platform admins. Joining and community activity are paused. Memberships and content are preserved.",
  },
};

export default async function CommunityPage({ params, searchParams }: PageProps<"/communities/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  const [community, categories, profile] = await Promise.all([
    getCommunity(id),
    getCategories(),
    getCurrentProfile(),
  ]);
  if (!community) notFound();

  const category = categories.find((c) => c.slug === community.category);
  const banner = community.status !== "approved" ? STATUS_BANNERS[community.status] : null;
  const isCreator = profile?.id === community.created_by;
  const isApproved = community.status === "approved";
  const [members, myRole] = await Promise.all([
    isApproved ? getMembers(community.id) : [],
    profile ? getMyRole(community.id, profile.id) : null,
  ]);
  const created = new Date(community.created_at).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 sm:px-6 sm:pt-8">
      <Link href="/communities" className="mb-5 inline-flex text-sm font-medium text-slate-500 hover:text-indigo-600">← Back to explore</Link>
      <div className={`h-32 rounded-3xl bg-gradient-to-br sm:h-44 ${gradientFor(community.color)}`} />

      <div className="px-2 pb-12 sm:px-8 sm:pb-16">
        <div className="relative -mt-10 flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-4xl shadow-md ring-4 ring-white">
          {community.icon}
        </div>

        {query.adminTransferred === "1" && myRole === "member" && (
          <p role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Admin role transferred. You are now a regular member and can leave the community if you choose.</p>
        )}

        {banner && (
          <div className={`mt-6 rounded-2xl border px-4 py-3 text-sm ${banner.className}`}>
            {banner.text}
            {community.status === "rejected" && community.rejection_reason && (
              <> Reason: {community.rejection_reason}</>
            )}
            {community.status === "suspended" && community.suspension_reason && <p className="mt-2 whitespace-pre-wrap break-words">Reason: {community.suspension_reason}</p>}
          </div>
        )}

        <div className="mt-6 flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{community.name}</h1>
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

          {(isApproved || (community.status === "suspended" && myRole)) && (
            <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:items-end">
              <MembershipButton communityId={community.id} communityName={community.name} role={myRole} />
              {isApproved && myRole === "admin" && <Link href={`/communities/${community.id}/settings`} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-medium text-slate-600 hover:border-indigo-200 hover:text-indigo-700">Community settings</Link>}
            </div>
          )}
        </div>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-6">
            {isApproved && <Events communityId={community.id} role={myRole} />}
            {isApproved && <Announcements communityId={community.id} role={myRole} />}
            <section className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">About</h2>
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

          {isApproved && (
            <aside aria-label="Community information" className="min-w-0 space-y-6">
              {myRole && <section className="rounded-3xl border border-indigo-100 bg-indigo-50/60 p-6 sm:p-8">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Community decisions</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">Raise concerns and take part in member votes.</p>
                <Link href={`/communities/${community.id}/votes`} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-indigo-700 ring-1 ring-indigo-200 transition hover:bg-indigo-100">View community votes <span aria-hidden="true">&rarr;</span></Link>
              </section>}
            <section className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Members · {members.length}
              </h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {members.map((m) =>
                  m.profile ? (
                    <li key={m.profile.id} className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700">
                        {m.profile.full_name.charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-medium">{m.profile.full_name}</span>
                          {m.role === "admin" && (
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                              Admin
                            </span>
                          )}
                          {m.profile.id === profile?.id && (
                            <span className="text-xs text-slate-400">(you)</span>
                          )}
                        </span>
                        {m.profile.department && (
                          <span className="block truncate text-sm text-slate-500">
                            {m.profile.department}
                          </span>
                        )}
                      </span>
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
            </aside>
          )}
        </div>
      </div>
    </main>
  );
}
