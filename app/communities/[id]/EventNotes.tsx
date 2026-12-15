"use client";

import { useActionState, useState } from "react";
import { getParticipantNotes, replyToParticipantNote, saveParticipantNote, type EventNoteState } from "@/app/actions/event-notes";
import { FormError } from "@/app/components/AuthCard";
import type { CommunityEvent, ParticipantNote } from "@/lib/events/shared";

const button="rounded-xl px-4 py-2.5 text-sm font-medium disabled:opacity-50";
const textarea="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-normal disabled:bg-slate-50 dark:disabled:bg-slate-950";

export default function EventNotes({event,isAdmin}:{event:CommunityEvent;isAdmin:boolean}){
  const [open,setOpen]=useState(false);
  const [message,setMessage]=useState(event.my_note?.message??"");
  const [state,action,pending]=useActionState<EventNoteState,FormData>(saveParticipantNote.bind(null,event.community_id,event.id),{});
  const [removeState,remove,removing]=useActionState<EventNoteState,FormData>(saveParticipantNote.bind(null,event.community_id,event.id),{});
  const inactive=event.status==="cancelled";
  return <div className="mt-3 min-w-0 space-y-3">
    {(!inactive || event.my_note) && <button type="button" disabled={pending||removing} aria-expanded={open} onClick={()=>setOpen(!open)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-950 hover:text-indigo-700 dark:hover:text-indigo-300 disabled:opacity-50">{open?"Close note":event.my_note?"Your note & reply":"Add a note to the organizer"}</button>}
    {open && <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4">
      <form action={action} className="space-y-3">
        <label className="block text-sm font-semibold">Question or preference <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
          <textarea name="message" rows={3} maxLength={1000} required disabled={pending||removing||inactive} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Can I bring a friend from another community? I prefer pizza. I'm coming for GE250 points." className={textarea}/>
        </label>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">Only you and community admins can read this. Sending a note does not mark you as going or confirm your request. Check the organizer&apos;s reply.</p>
        <FormError message={state.error}/>
        {!inactive && <button disabled={pending||removing} className={`${button} bg-indigo-600 text-white`}>{pending?"Saving...":event.my_note?"Update note":"Send note"}</button>}
        {state.saved && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">Note saved.</p>}
      </form>
      {event.my_note && <>
        <div className="rounded-xl border border-indigo-100 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950 p-3">
          <h4 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">Organizer&apos;s reply</h4>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-slate-200">{event.my_note.reply??"No reply yet. Your note has been sent to the organizer."}</p>
        </div>
        <form action={remove}>
          <input type="hidden" name="message" value=""/>
          <button disabled={pending||removing} className={`${button} border border-red-100 dark:border-red-900 bg-white dark:bg-slate-900 text-red-700 dark:text-red-300`}>{removing?"Removing...":"Remove my note"}</button>
          <FormError message={removeState.error}/>
        </form>
      </>}
      {inactive && <p className="text-xs text-slate-500 dark:text-slate-400">This event is cancelled. You can still read or remove your note.</p>}
    </div>}
    {isAdmin && <OrganizerNotes event={event}/>}
  </div>;
}

function OrganizerNotes({event}:{event:CommunityEvent}){
  const [notes,setNotes]=useState<ParticipantNote[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const [open,setOpen]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState<string>();
  async function load(more=false){
    if(pending)return;
    setOpen(true);setPending(true);setError(undefined);
    try{
      const result=await getParticipantNotes(event.community_id,event.id,more?next:null);
      if(result.error)setError(result.error);
      else{setNotes(previous=>more?[...previous,...result.notes]:result.notes);setNext(result.next);}
    }catch{setError("Couldn't load participant notes. Please try again.");}
    finally{setPending(false);}
  }
  return <div>
    <button type="button" disabled={pending} aria-expanded={open} onClick={()=>open?setOpen(false):void load()} className="rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 dark:text-indigo-300 disabled:opacity-50">{open?"Hide participant notes":`Participant notes (${event.note_count??0})`}</button>
    {open && <div className="mt-2 space-y-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold">Private participant notes</h4><button type="button" disabled={pending} onClick={()=>void load()} className="rounded-lg px-2 py-1 text-sm text-indigo-700 dark:text-indigo-300 disabled:opacity-50">Refresh notes</button></div>
      <FormError message={error}/>
      {pending && <p role="status" className="text-sm">Loading notes...</p>}
      {!pending&&!error&&notes.length===0&&<p className="text-sm text-slate-500 dark:text-slate-400">No participant notes yet.</p>}
      {notes.map(note=><article key={`${note.user_id}:${note.updated_at}`} className="space-y-3 border-t border-slate-200 dark:border-slate-700 pt-4">
        <h5 className="text-sm font-semibold">{note.profile?.full_name??"Community member"}</h5>
        <p className="whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-slate-200">{note.message}</p>
        {event.status==="scheduled"?<ReplyForm event={event} note={note} onSaved={()=>void load()}/>:note.reply&&<p className="whitespace-pre-wrap break-words text-sm text-slate-600 dark:text-slate-300">Reply: {note.reply}</p>}
      </article>)}
      {next&&<button type="button" disabled={pending} onClick={()=>void load(true)} className={`${button} border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300`}>Load more notes</button>}
    </div>}
  </div>;
}

function ReplyForm({event,note,onSaved}:{event:CommunityEvent;note:ParticipantNote;onSaved:()=>void}){
  const [reply,setReply]=useState(note.reply??"");
  const [state,action,pending]=useActionState<EventNoteState,FormData>(async(previous,data)=>{
    const result=await replyToParticipantNote(event.community_id,event.id,note.user_id,note.updated_at,previous,data);
    if(result.saved)onSaved();return result;
  },{});
  return <form action={action} className="space-y-2">
    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Your reply to {note.profile?.full_name??"this participant"}
      <textarea name="reply" required maxLength={1000} rows={2} disabled={pending} value={reply} onChange={e=>setReply(e.target.value)} className={textarea}/>
    </label>
    <FormError message={state.error}/>
    <button disabled={pending} className={`${button} bg-indigo-600 text-white`}>{pending?"Sending...":note.reply?"Update reply":"Send reply"}</button>
  </form>;
}
