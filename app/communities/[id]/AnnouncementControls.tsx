"use client";

import { useActionState, useId, useRef, useState } from "react";
import { deleteAnnouncement, type AnnouncementState } from "@/app/actions/announcements";
import { FormError } from "@/app/components/AuthCard";
import type { Announcement } from "@/lib/announcements/shared";
import AnnouncementForm from "./AnnouncementForm";

export default function AnnouncementControls({ communityId, announcement }: {
  communityId: string;
  announcement: Pick<Announcement, "id" | "title" | "body">;
}) {
  const [mode, setMode] = useState<"idle" | "edit" | "delete">("idle");
  const [saved, setSaved] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  function close(savedChanges = false) {
    const trigger = mode === "edit" ? editButton : deleteButton;
    setMode("idle");
    setSaved(savedChanges);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  return (
    <div className="mt-4">
      <div className="flex gap-2">
        <button ref={editButton} type="button" disabled={mode !== "idle"} aria-expanded={mode === "edit"} aria-controls={mode === "edit" ? panelId : undefined}
          onClick={() => { setSaved(false); setMode("edit"); }}
          aria-label={`Edit announcement: ${announcement.title}`}
          className="rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950 disabled:opacity-40">Edit</button>
        <button ref={deleteButton} type="button" disabled={mode !== "idle"} aria-expanded={mode === "delete"} aria-controls={mode === "delete" ? panelId : undefined}
          onClick={() => { setSaved(false); setMode("delete"); }}
          aria-label={`Delete announcement: ${announcement.title}`}
          className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950 disabled:opacity-40">Delete</button>
      </div>
      {saved && <p role="status" className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">Announcement updated.</p>}
      {mode !== "idle" && (
        <div id={panelId} className="mt-3">
          {mode === "edit" ? (
            <AnnouncementForm communityId={communityId} announcement={announcement} onSaved={() => close(true)} onCancel={() => close()} />
          ) : (
            <DeleteConfirmation communityId={communityId} announcementId={announcement.id} onCancel={() => close()} />
          )}
        </div>
      )}
    </div>
  );
}

function DeleteConfirmation({ communityId, announcementId, onCancel }: {
  communityId: string;
  announcementId: string;
  onCancel: () => void;
}) {
  const [state, action, pending] = useActionState<AnnouncementState>(
    () => deleteAnnouncement(communityId, announcementId), {},
  );
  const headingId = useId();
  return (
    <form action={action} aria-labelledby={headingId} className="space-y-3 rounded-2xl border border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-950/50 p-4">
      <p id={headingId} className="font-semibold text-slate-900 dark:text-slate-50">Delete this announcement?</p>
      <p className="text-sm text-slate-600 dark:text-slate-300">It will be removed for all members. This can&apos;t be undone.</p>
      <FormError message={state.error} />
      <div className="flex flex-wrap gap-3">
        <button type="button" autoFocus disabled={pending} onClick={onCancel} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50">Keep announcement</button>
        <button type="submit" disabled={pending} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">{pending ? "Deleting…" : "Delete announcement"}</button>
      </div>
    </form>
  );
}
