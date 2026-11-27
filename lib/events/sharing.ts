import { EVENT_TIME_ZONE, type CommunityEvent } from "./shared";

export function eventShareDetails(event: CommunityEvent, origin: string) {
  const url = new URL(`/communities/${event.community_id}`, origin);
  url.searchParams.set("event", event.id);
  url.hash = `event-${event.id}`;
  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIME_ZONE, dateStyle: "full", timeStyle: "short", hourCycle: "h23",
  }).format(new Date(event.starts_at));
  const text = [
    event.status === "cancelled" ? `Cancelled: ${event.title}` : event.title,
    `${date} (Istanbul time)`,
    `Location: ${event.location}`,
    "Sign in and join the community to view the event.",
  ].join("\n");
  return {
    title: event.status === "cancelled" ? `Cancelled: ${event.title}` : event.title,
    text,
    url: url.href,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(`${text}\n${url.href}`)}`,
  };
}
