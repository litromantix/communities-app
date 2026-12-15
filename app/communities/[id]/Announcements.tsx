import { getAnnouncements, ANNOUNCEMENT_FEED_LIMIT } from "@/lib/announcements";
import type { CommunityRole } from "@/lib/communities/shared";
import AnnouncementForm from "./AnnouncementForm";
import AnnouncementControls from "./AnnouncementControls";

export default async function Announcements({ communityId, role }: {
  communityId: string;
  role: CommunityRole | null;
}) {
  const { announcements, error } = role
    ? await getAnnouncements(communityId)
    : { announcements: [], error: undefined };

  return (
    <section aria-labelledby="announcements-heading" className="min-w-0 rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-5 sm:p-8">
      <div className="mb-6">
        <h2 id="announcements-heading" className="text-xl font-bold tracking-tight">Announcements</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">The latest news from your community admins.</p>
      </div>
      {!role ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-6 text-center">
          <h3 className="font-semibold text-slate-800 dark:text-slate-100">Stay in the loop</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">Join this community to read announcements and keep up with what&apos;s happening.</p>
        </div>
      ) : error ? (
        <p role="alert" className="rounded-xl bg-amber-50 dark:bg-amber-950 p-4 text-sm text-amber-800 dark:text-amber-200">{error}</p>
      ) : (
        <>
          {role === "admin" && <AnnouncementForm communityId={communityId} />}
          {announcements.length === 0 ? (
            <div className="py-8 text-center">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100">No announcements yet</h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{role === "admin" ? "Welcome your members with a first update." : "Updates from your community admins will appear here."}</p>
            </div>
          ) : (
            <div className={role === "admin" ? "mt-6 space-y-6" : "space-y-6"}>
              {announcements.map((announcement) => (
                <article key={announcement.id} id={`announcement-${announcement.id}`} className="scroll-mt-36 border-t border-slate-100 dark:border-slate-800 pt-6">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-indigo-700 dark:text-indigo-300">{announcement.author?.full_name ?? "Community admin"}</span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={announcement.created_at}>
                      {new Date(announcement.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Istanbul" })}
                    </time>
                    {announcement.updated_at && <span title={`Edited ${new Date(announcement.updated_at).toLocaleString("en-GB", { timeZone: "Europe/Istanbul" })}`}>(edited)</span>}
                  </div>
                  <h3 className="mt-2 text-lg font-semibold leading-snug tracking-tight">{announcement.title}</h3>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">{announcement.body}</p>
                  {role === "admin" && <AnnouncementControls communityId={communityId} announcement={{ id: announcement.id, title: announcement.title, body: announcement.body }} />}
                </article>
              ))}
              {announcements.length === ANNOUNCEMENT_FEED_LIMIT && (
                <p className="text-xs text-slate-500 dark:text-slate-400">Showing the latest {ANNOUNCEMENT_FEED_LIMIT} announcements.</p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
