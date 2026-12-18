"use client";

import { useActionState, useId, useState } from "react";
import { publishAnnouncement, updateAnnouncement, type AnnouncementState } from "@/app/actions/announcements";
import { Field, FormError, SubmitButton } from "@/app/components/AuthCard";
import { ANNOUNCEMENT_TITLE_MAX, ANNOUNCEMENT_BODY_MAX, type Announcement } from "@/lib/announcements/shared";

export default function AnnouncementForm({ communityId, announcement, onSaved, onCancel }: {
  communityId: string;
  announcement?: Pick<Announcement, "id" | "title" | "body">;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(announcement?.title ?? "");
  const [body, setBody] = useState(announcement?.body ?? "");
  const countId = useId();
  const [state, action, pending] = useActionState<AnnouncementState, FormData>(
    async (_previous, formData) => {
      const result = announcement
        ? await updateAnnouncement(communityId, announcement.id, formData)
        : await publishAnnouncement(communityId, formData);
      if (result.updated) onSaved?.();
      if (result.published) {
        setTitle("");
        setBody("");
      }
      return result;
    },
    {},
  );

  return (
    <form action={action} className="space-y-4 rounded-2xl border border-indigo-100 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/40 p-4 sm:p-5">
      <div>
        <h3 className="font-semibold text-slate-900 dark:text-slate-50">{announcement ? "Edit announcement" : "Share an update"}</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">Announcements are visible to community members.</p>
      </div>
      <fieldset disabled={pending} className="min-w-0 space-y-4 disabled:opacity-70">
        <Field label="Title" name="title" required minLength={3} maxLength={ANNOUNCEMENT_TITLE_MAX} autoFocus={Boolean(announcement)}
          placeholder="e.g. Welcome to the community!" value={title}
          onChange={(event) => setTitle(event.target.value)} />
        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Message</span>
          <textarea name="body" required maxLength={ANNOUNCEMENT_BODY_MAX} rows={5}
            placeholder="Share news, plans, or something members should know."
            value={body} onChange={(event) => setBody(event.target.value)}
            aria-describedby={countId}
            className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15" />
        </label>
        <p id={countId} className="text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">{body.length.toLocaleString("en-US")} / {ANNOUNCEMENT_BODY_MAX.toLocaleString("en-US")}</p>
      </fieldset>
      <FormError message={state.error} />
      {state.published && !pending && (
        <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-950 px-3.5 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">Announcement published.</p>
      )}
      <div className="flex items-center gap-3">
        {onCancel && <button type="button" disabled={pending} onClick={onCancel} className="shrink-0 whitespace-nowrap rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-medium text-slate-600 dark:text-slate-300 disabled:opacity-50">Cancel</button>}
        <SubmitButton pending={pending}>{announcement ? "Save changes" : "Publish announcement"}</SubmitButton>
      </div>
    </form>
  );
}
