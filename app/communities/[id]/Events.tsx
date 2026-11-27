import { getEvents } from "@/lib/events";
import type { CommunityRole } from "@/lib/communities/shared";
import { CreateEvent, EventCard } from "./EventControls";

export default async function Events({ communityId, role }: { communityId: string; role: CommunityRole | null }) {
  const { events, error } = role ? await getEvents(communityId) : { events: [], error: undefined };
  return (
    <section aria-labelledby="events-heading" className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-8">
      <div className="mb-5">
        <h2 id="events-heading" className="text-xl font-bold tracking-tight">Upcoming events</h2>
        <p className="mt-1 text-sm text-slate-500">Make plans with your community. All times are Istanbul time.</p>
      </div>
      {!role ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">Join this community to see events and let others know you&apos;re going.</p>
      ) : error ? (
        <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">{error}</p>
      ) : (
        <>
          {role === "admin" && <CreateEvent communityId={communityId} />}
          {events.length ? (
            <div className="mt-5 space-y-5">
              {events.map((event) => <EventCard key={event.id} event={event} isAdmin={role === "admin"} />)}
              {events.length === 20 && <p className="text-xs text-slate-500">Showing the next 20 events.</p>}
            </div>
          ) : (
            <div className="py-7 text-center">
              <h3 className="font-semibold text-slate-800">No upcoming events yet</h3>
              <p className="mt-2 text-sm text-slate-500">{role === "admin" ? "Plan your first meetup and invite members to join." : "Check back for your community?s next meetup."}</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
