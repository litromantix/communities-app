"use client";

import { useEffect, useId, useState } from "react";
import type { CommunityEvent } from "@/lib/events/shared";
import { eventShareDetails } from "@/lib/events/sharing";

export default function EventShare({ event }: { event: CommunityEvent }) {
  const [details, setDetails] = useState<ReturnType<typeof eventShareDetails> | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const panelId = useId();

  useEffect(() => {
    // Keep shared destinations after login or joining, when the card first appears.
    if (new URLSearchParams(window.location.search).get("event") === event.id) {
      document.getElementById(`event-${event.id}`)?.scrollIntoView({ block: "start" });
    }
  }, [event.id]);

  function toggle() {
    setMessage("");
    setCanShare(typeof navigator.share === "function");
    setDetails(details ? null : eventShareDetails(event, window.location.origin));
  }

  async function copyLink() {
    if (!details || pending) return;
    setPending(true);
    try {
      await navigator.clipboard.writeText(details.url);
      setMessage("Link copied.");
    } catch {
      setMessage("Couldn't copy automatically. Select the event link below and copy it.");
    } finally { setPending(false); }
  }

  async function share() {
    if (!details || pending) return;
    setMessage("");
    setPending(true);
    try {
      await navigator.share({ title: details.title, text: details.text, url: details.url });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        setMessage("Sharing didn't open. Try WhatsApp or copy the link instead.");
      }
    } finally { setPending(false); }
  }

  return (
    <div className="mt-3 min-w-0">
      <button type="button" onClick={toggle} disabled={pending} aria-expanded={Boolean(details)} aria-controls={panelId} aria-label={`Share event: ${event.title}`} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-950 hover:text-indigo-700 dark:hover:text-indigo-300 disabled:opacity-50">
        <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path strokeLinecap="round" strokeLinejoin="round" d="M12 16V3m0 0L7 8m5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6" /></svg>
        Share event
      </button>
      {details && (
        <div id={panelId} role="group" aria-label={`Sharing options for ${event.title}`} className="mt-2 min-w-0 space-y-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4">
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">Share the title, time, location, and link. People still need to sign in and join the community to view the event.</p>
          <div className="flex flex-wrap gap-2">
            <a href={details.whatsappUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">WhatsApp <span className="sr-only">(opens in a new tab)</span></a>
            <button type="button" onClick={copyLink} disabled={pending} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50">Copy link</button>
            {canShare && <button type="button" onClick={share} disabled={pending} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50">More options</button>}
          </div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Event link
            <input type="text" readOnly value={details.url} onFocus={e => e.currentTarget.select()} className="mt-1.5 w-full min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-600 dark:text-slate-300" />
          </label>
          {message && <p role="status" className="text-sm text-slate-700 dark:text-slate-200">{message}</p>}
        </div>
      )}
    </div>
  );
}
