export const EVENT_TIME_ZONE = "Europe/Istanbul";
export type EventQuestion = { id: string; label: string; required: boolean };
export type EventSignupResponse = { user_id: string; answers: Record<string, string>; profile: { full_name: string } | null };
export type CommunityEvent = {
  id: string; community_id: string; title: string; description: string;
  location: string; starts_at: string; status: "scheduled" | "cancelled";
  going_count: number; is_going: boolean;
  signup_questions?: EventQuestion[]; my_answers?: Record<string, string> | null;
};
export function validEventQuestions(value: unknown): value is EventQuestion[] {
  return Array.isArray(value) && value.length <= 5
    && value.every(q => q && typeof q.id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(q.id)
      && typeof q.label === "string" && q.label.trim().length >= 1 && q.label.trim().length <= 160
      && typeof q.required === "boolean")
    && new Set(value.map(q => q.id)).size === value.length;
}
export type EventValues = { title: string; description: string; location: string; startsAt: string };

// HTML datetime-local has no zone. Convert using IANA rules rather than the
// browser/server's local timezone or a hardcoded UTC offset.
export function eventTimeInput(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
export function parseEventTime(input: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) return null;
  const wall = Date.parse(`${input}:00Z`);
  if (!Number.isFinite(wall)) return null;
  let candidate = wall;
  for (let i = 0; i < 3; i++) {
    const rendered = eventTimeInput(new Date(candidate).toISOString());
    if (rendered === input) return new Date(candidate).toISOString();
    candidate += wall - Date.parse(`${rendered}:00Z`);
  }
  return null;
}
export function validateEvent(values: EventValues, now = Date.now()): { error?: string; startsAt?: string } {
  if (values.title.length < 3 || values.title.length > 120) return { error: "Title must be between 3 and 120 characters." };
  if (!values.description || values.description.length > 3000) return { error: "Description must be between 1 and 3,000 characters." };
  if (!values.location || values.location.length > 200) return { error: "Location must be between 1 and 200 characters." };
  const startsAt = parseEventTime(values.startsAt);
  if (!startsAt) return { error: "Choose a valid date and time in Istanbul time." };
  if (Date.parse(startsAt) <= now) return { error: "Choose a date and time in the future." };
  return { startsAt };
}
