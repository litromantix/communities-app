import Link from "next/link";
import Form from "next/form";
import { getModerationCommunities } from "@/lib/moderation";
import { moderationPage, MODERATION_PAGE_SIZE } from "@/lib/moderation/shared";
import ModerationForm from "./ModerationForm";

type Params = Record<string, string | string[] | undefined>;
export default async function CommunityModeration({ params }: { params: Params }) {
  const query = typeof params.moderationQ === "string" ? params.moderationQ.trim().slice(0,60) : "";
  const status = params.moderationStatus === "approved" || params.moderationStatus === "suspended" ? params.moderationStatus : null;
  const page = moderationPage(params.moderationPage);
  const { communities, count, error } = await getModerationCommunities(query,status,page);
  function href(next: number) {
    const search = new URLSearchParams({ moderationPage: String(next) });
    if (query) search.set("moderationQ",query);
    if (status) search.set("moderationStatus",status);
    return `/admin?${search}#community-moderation`;
  }
  return (
    <section id="community-moderation" className="mt-10 border-t border-slate-200 dark:border-slate-700 pt-8">
      <h2 className="text-2xl font-bold tracking-tight">Manage communities</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">Suspend a community when platform rules require it, or restore access after review. Members and content are preserved.</p>
      <Form action="/admin" className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:flex-row sm:items-end">
        <label className="block min-w-0 flex-1 text-sm font-medium">Community name<input name="moderationQ" type="search" maxLength={60} defaultValue={query} className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-3" /></label>
        <label className="block text-sm font-medium">Status<select name="moderationStatus" defaultValue={status ?? "all"} className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-3"><option value="all">All managed communities</option><option value="approved">Approved</option><option value="suspended">Suspended</option></select></label>
        <button className="rounded-xl bg-slate-900 dark:bg-indigo-600 px-4 py-3 text-sm font-semibold text-white dark:hover:bg-indigo-700">Filter</button>
      </Form>
      {error ? <p role="alert" className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950 p-4 text-sm text-amber-800 dark:text-amber-200">{error}</p> : (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">{count} matching {count === 1 ? "community" : "communities"}</p>
          {!communities.length && <p className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 p-6 text-sm text-slate-500 dark:text-slate-400">No communities on this page. Try another filter or return to the first page.</p>}
          {communities.map((community) => (
            <article key={community.id} className="min-w-0 rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><Link href={`/communities/${community.id}`} className="break-words text-lg font-semibold hover:text-indigo-700 dark:hover:text-indigo-300">{community.icon} {community.name}</Link><span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${community.status === "suspended" ? "bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300" : "bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200"}`}>{community.status}</span></div>
              {community.status === "suspended" && community.suspension_reason && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600 dark:text-slate-300">{community.suspension_reason}</p>}
              <Link href={`/admin/communities/${community.id}`} className="mt-3 inline-flex text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:underline">View moderation history</Link>
              <ModerationForm community={community} />
            </article>
          ))}
          <nav aria-label="Community moderation pages" className="flex flex-wrap items-center gap-4 text-sm font-medium text-indigo-700 dark:text-indigo-300">
            {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
            {page > 1 && <Link href={href(1)}>First page</Link>}
            <span className="text-slate-500 dark:text-slate-400">Page {page}</span>
            {page * MODERATION_PAGE_SIZE < count && <Link href={href(page + 1)}>Next</Link>}
          </nav>
        </div>
      )}
    </section>
  );
}
