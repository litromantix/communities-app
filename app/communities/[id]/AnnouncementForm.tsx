"use client";

import { useActionState, useState } from "react";
import { publishAnnouncement, type AnnouncementState } from "@/app/actions/announcements";
import { Field, FormError, SubmitButton } from "@/app/components/AuthCard";
import { ANNOUNCEMENT_TITLE_MAX, ANNOUNCEMENT_BODY_MAX } from "@/lib/announcements/shared";

export default function AnnouncementForm({ communityId }: { communityId: string }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [state, action, pending] = useActionState<AnnouncementState, FormData>(
    async (_previous, formData) => {
      const result = await publishAnnouncement(communityId, formData);
      if (result.published) {
        setTitle("");
        setBody("");
      }
      return result;
    },
    {},
  );

  return (
    <form action={action} className="space-y-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 sm:p-5">
      <div>
        <h3 className="font-semibold text-slate-900">Share an update</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">Announcements are visible to community members.</p>
      </div>
      <fieldset disabled={pending} className="min-w-0 space-y-4 disabled:opacity-70">
        <Field label="Title" name="title" required minLength={3} maxLength={ANNOUNCEMENT_TITLE_MAX}
          placeholder="e.g. Welcome to the community!" value={title}
          onChange={(event) => setTitle(event.target.value)} />
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Message</span>
          <textarea name="body" required maxLength={ANNOUNCEMENT_BODY_MAX} rows={5}
            placeholder="Share news, plans, or something members should know."
            value={body} onChange={(event) => setBody(event.target.value)}
            aria-describedby="announcement-message-count"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15" />
        </label>
        <p id="announcement-message-count" className="text-right text-xs tabular-nums text-slate-500">{body.length.toLocaleString("en-US")} / {ANNOUNCEMENT_BODY_MAX.toLocaleString("en-US")}</p>
      </fieldset>
      <FormError message={state.error} />
      {state.published && !pending && (
        <p role="status" className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">Announcement published.</p>
      )}
      <SubmitButton pending={pending}>Publish announcement</SubmitButton>
    </form>
  );
}
