"use client";

import { useActionState, useId, useRef, useState } from "react";
import { saveEvent, cancelEvent, setEventRsvp, type EventState } from "@/app/actions/events";
import { Field, FormError, SubmitButton } from "@/app/components/AuthCard";
import { EVENT_TIME_ZONE, eventTimeInput, type CommunityEvent } from "@/lib/events/shared";
import EventShare from "./EventShare";
import EventNotes from "./EventNotes";

const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15";

function EventForm({ communityId, event, onSaved, onCancel }: {
  communityId: string; event?: CommunityEvent; onSaved: () => void; onCancel: () => void;
}) {
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [location, setLocation] = useState(event?.location ?? "");
  const [startsAt, setStartsAt] = useState(event ? eventTimeInput(event.starts_at) : "");
  const [state, action, pending] = useActionState<EventState, FormData>(async (_previous, data) => {
    const result = await saveEvent(communityId, event?.id ?? null, data);
    if (result.saved) onSaved();
    return result;
  }, {});
  const timeHelp = useId();
  return (
    <form action={action} className="space-y-4 rounded-2xl border border-indigo-100 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/40 p-4 sm:p-5">
      <h3 className="font-semibold">{event ? "Edit event" : "Create an event"}</h3>
      <fieldset disabled={pending} className="min-w-0 space-y-4 disabled:opacity-60">
        <Field label="Event title" name="title" minLength={3} maxLength={120} required autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Friday board game night" />
        <label className="block"><span className="text-sm font-medium text-slate-700 dark:text-slate-200">Description</span>
          <textarea name="description" rows={4} maxLength={3000} required value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} placeholder="What's planned? What should members bring?" />
        </label>
        <Field label="Location" name="location" maxLength={200} required value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Building, room, or online meeting link" />
        <Field label="Date and time (Istanbul)" name="startsAt" type="datetime-local" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} aria-describedby={timeHelp} />
        <p id={timeHelp} className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">Enter Istanbul local time, even if you are in another time zone. Events must start in the future.</p>
      </fieldset>
      <FormError message={state.error} />
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
        <button type="button" disabled={pending} onClick={onCancel} className="whitespace-nowrap rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-medium disabled:opacity-50">Cancel</button>
        <SubmitButton pending={pending}>{event ? "Save changes" : "Create event"}</SubmitButton>
      </div>
    </form>
  );
}

export function CreateEvent({ communityId }: { communityId: string }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  function close(success = false) {
    setOpen(false); setSaved(success);
    requestAnimationFrame(() => button.current?.focus());
  }
  return (
    <div>
      {open ? <EventForm communityId={communityId} onSaved={() => close(true)} onCancel={() => close()} /> : (
        <button ref={button} type="button" onClick={() => { setSaved(false); setOpen(true); }} className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700">+ Create event</button>
      )}
      {saved && <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">Event created.</p>}
    </div>
  );
}

export function EventCard({ event, isAdmin }: { event: CommunityEvent; isAdmin: boolean }) {
  const [mode, setMode] = useState<"idle" | "edit" | "cancel">("idle");
  const [saved, setSaved] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  function close(success = false) {
    const trigger = mode === "edit" ? editButton : cancelButton;
    setMode("idle"); setSaved(success);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  const cancelled = event.status === "cancelled";
  const date = new Date(event.starts_at);
  const dateText = new Intl.DateTimeFormat("en-GB", { timeZone: EVENT_TIME_ZONE, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  return (
    <article id={`event-${event.id}`} className={`min-w-0 scroll-mt-36 rounded-2xl border p-4 sm:p-5 ${cancelled ? "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" : "border-indigo-100 dark:border-indigo-900 bg-white dark:bg-slate-900"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <time dateTime={event.starts_at} className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{dateText} - Istanbul</time>
        {cancelled && <span className="rounded-full bg-red-50 dark:bg-red-950 px-3 py-1 text-xs font-semibold text-red-700 dark:text-red-300">Cancelled</span>}
      </div>
      <h3 className="mt-3 text-lg font-semibold tracking-tight">{event.title}</h3>
      <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">Location: {event.location}</p>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">{event.description}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
        <p className="text-sm text-slate-500 dark:text-slate-400"><span className="font-semibold text-slate-900 dark:text-slate-50">{event.going_count}</span> {cancelled ? "previously going" : "going"}</p>
        {(!cancelled || event.is_going) && <RsvpControl key={`${event.id}:${event.is_going}:${event.status}`} event={event} />}
      </div>
      <EventShare key={`${event.title}:${event.starts_at}:${event.location}:${event.status}`} event={event} />
      <EventNotes key={`${event.id}:${event.my_note?.updated_at??"none"}:${event.status}:${event.note_count??0}`} event={event} isAdmin={isAdmin}/>
      {isAdmin && !cancelled && (
        <div className="mt-4">
          <div className="flex gap-2">
            <button ref={editButton} type="button" disabled={mode !== "idle"} onClick={() => { setSaved(false); setMode("edit"); }} aria-label={`Edit event: ${event.title}`} className="rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950 disabled:opacity-40">Edit</button>
            <button ref={cancelButton} type="button" disabled={mode !== "idle"} onClick={() => { setSaved(false); setMode("cancel"); }} aria-label={`Cancel event: ${event.title}`} className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950 disabled:opacity-40">Cancel event</button>
          </div>
          {saved && <p role="status" className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">Event updated.</p>}
          {mode === "edit" && <div className="mt-3"><EventForm communityId={event.community_id} event={event} onSaved={() => close(true)} onCancel={() => close()} /></div>}
          {mode === "cancel" && <CancelEvent event={event} onCancel={() => close()} />}
        </div>
      )}
    </article>
  );
}

function RsvpControl({ event }: { event: CommunityEvent }) {
  const [state, action, pending] = useActionState<EventState>(
    () => setEventRsvp(event.community_id, event.id, !event.is_going), {},
  );
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <button type="submit" disabled={pending} aria-label={`${event.is_going ? "Cancel attendance for" : "Mark yourself as going to"} ${event.title}`} className={`rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${event.is_going ? "border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900" : "bg-indigo-600 text-white hover:bg-indigo-700"}`}>
        {pending ? "Updating..." : event.is_going ? "Cancel attendance" : "I'm going"}
      </button>
      <FormError message={state.error} />
    </form>
  );
}

function CancelEvent({ event, onCancel }: { event: CommunityEvent; onCancel: () => void }) {
  const [state, action, pending] = useActionState<EventState>(() => cancelEvent(event.community_id, event.id), {});
  const headingId = useId();
  return (
    <form action={action} aria-labelledby={headingId} className="mt-3 space-y-3 rounded-xl border border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-950/50 p-4">
      <p id={headingId} className="font-semibold">Cancel this event?</p>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">Members will see it marked as cancelled. It cannot be reopened.</p>
      <FormError message={state.error} />
      <div className="flex flex-wrap gap-3">
        <button type="button" autoFocus disabled={pending} onClick={onCancel} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium disabled:opacity-50">Keep event</button>
        <button type="submit" disabled={pending} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{pending ? "Cancelling..." : "Confirm cancellation"}</button>
      </div>
    </form>
  );
}
