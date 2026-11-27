"use client";

import { useActionState, useState } from "react";
import { getEventSignupResponses, setEventRsvp, type EventState } from "@/app/actions/events";
import { FormError } from "@/app/components/AuthCard";
import type { CommunityEvent, EventQuestion, EventSignupResponse } from "@/lib/events/shared";

const button = "rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50";

export function SignupQuestions({ questions, onChange, locked }: {
  questions: EventQuestion[]; onChange: (questions: EventQuestion[]) => void; locked: boolean;
}) {
  return (
    <div className="space-y-3 border-t border-indigo-100 pt-4">
      <input type="hidden" name="signupQuestions" value={JSON.stringify(questions)} />
      <h4 className="text-sm font-semibold">Signup form <span className="font-normal text-slate-500">(optional)</span></h4>
      <p className="text-xs leading-relaxed text-slate-500">Ask up to 5 short-answer questions, such as experience level or equipment needed. Answers are visible only to the student and community admins. Avoid sensitive personal information.</p>
      {locked && <p className="text-xs text-amber-800">Questions are locked while people are going. You can still edit the event details.</p>}
      {questions.map((question,index) => (
        <div key={question.id} className="space-y-2 rounded-xl border border-indigo-100 bg-white p-3">
          <label className="block text-sm font-medium">Question {index+1}
            <input value={question.label} disabled={locked} required maxLength={160} onChange={e => onChange(questions.map(q => q.id===question.id ? {...q,label:e.target.value} : q))} placeholder="e.g. Do you need to borrow equipment?" className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal disabled:bg-slate-50" />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={question.required} disabled={locked} onChange={e => onChange(questions.map(q => q.id===question.id ? {...q,required:e.target.checked} : q))} /> Required</label>
            <button type="button" disabled={locked} onClick={() => onChange(questions.filter(q => q.id!==question.id))} aria-label={`Remove question ${index+1}`} className="rounded-lg px-3 py-2 text-sm text-red-700 disabled:opacity-50">Remove</button>
          </div>
        </div>
      ))}
      {questions.length<5 && <button type="button" disabled={locked} onClick={() => onChange([...questions,{id:crypto.randomUUID(),label:"",required:true}])} className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm font-medium text-indigo-700 disabled:opacity-50">+ Add a question</button>}
    </div>
  );
}

export function AttendanceControl({ event }: { event: CommunityEvent }) {
  const questions = event.signup_questions ?? [];
  const [open,setOpen] = useState(false);
  const [answers,setAnswers] = useState<Record<string,string>>(event.my_answers ?? {});
  const [state,register,pending] = useActionState<EventState,FormData>(async (_previous,data) => {
    const responses = Object.fromEntries(questions.map(q => [q.id,String(data.get(q.id) ?? "").trim()]));
    const result = await setEventRsvp(event.community_id,event.id,true,responses);
    if (result.saved) setOpen(false);
    return result;
  },{});
  const [cancelState,cancel,cancelling] = useActionState<EventState>(() => setEventRsvp(event.community_id,event.id,false),{});
  const inactive = event.status==="cancelled";
  return (
    <div className="mt-4 min-w-0 space-y-3">
      <div className="flex flex-wrap gap-2">
        {event.is_going ? <>
          <form action={cancel}><button disabled={cancelling || pending} className={`${button} border border-emerald-200 bg-emerald-50 text-emerald-800`}>{cancelling ? "Updating..." : "Cancel attendance"}</button></form>
          {questions.length>0 && <button type="button" disabled={pending || cancelling} aria-expanded={open} onClick={() => setOpen(!open)} className={`${button} border border-slate-200 text-slate-700`}>Your answers</button>}
        </> : questions.length>0 ? <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={`${button} bg-indigo-600 text-white`}>{open ? "Close signup form" : "I'm going"}</button>
          : !inactive && <form action={register}><button disabled={pending} className={`${button} bg-indigo-600 text-white`}>{pending ? "Updating..." : "I'm going"}</button></form>}
      </div>
      <FormError message={cancelState.error} />
      {!open && <FormError message={state.error} />}
      {!open && state.saved && event.is_going && <p role="status" className="text-sm text-emerald-700">Your signup is saved.</p>}
      {open && <form action={register} className="space-y-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
        <h4 className="font-semibold">{event.is_going ? "Your signup answers" : "Sign up for this event"}</h4>
        <p className="text-xs leading-relaxed text-slate-500">Only you and community admins can read your answers. Each answer can be up to 500 characters.</p>
        <fieldset disabled={pending || cancelling || inactive} className="min-w-0 space-y-4">
          {questions.map(q => <label key={q.id} className="block text-sm font-medium">{q.label} <span className="font-normal text-slate-500">{q.required ? "(required)" : "(optional)"}</span>
            <textarea name={q.id} required={q.required} maxLength={500} rows={2} value={answers[q.id] ?? ""} onChange={e => setAnswers({...answers,[q.id]:e.target.value})} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal" />
          </label>)}
        </fieldset>
        <FormError message={state.error} />
        {inactive ? <p className="text-sm text-slate-500">This event is cancelled. Answers can no longer be changed.</p> : <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending || cancelling} onClick={() => setOpen(false)} className={`${button} border border-slate-200 bg-white text-slate-700`}>Cancel</button>
          <button disabled={pending || cancelling} className={`${button} bg-indigo-600 text-white`}>{pending ? "Saving..." : event.is_going ? "Save answers" : "Submit and join event"}</button>
        </div>}
      </form>}
    </div>
  );
}

export function SignupResponses({ event }: { event: CommunityEvent }) {
  const [responses,setResponses] = useState<EventSignupResponse[]>([]);
  const [next,setNext] = useState<string|null>(null);
  const [open,setOpen] = useState(false);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState<string>();
  async function load(more = false) {
    if (pending) return;
    setPending(true); setError(undefined); setOpen(true);
    try {
      const result = await getEventSignupResponses(event.community_id,event.id,more ? next : null);
      if (result.error) setError(result.error);
      else { setResponses(previous => more ? [...previous,...result.responses] : result.responses); setNext(result.next); }
    } catch { setError("Couldn't load responses. Please try again."); }
    finally { setPending(false); }
  }
  return (
    <div className="mt-3">
      <button type="button" disabled={pending} onClick={() => open ? setOpen(false) : void load()} aria-expanded={open} className="rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 disabled:opacity-50">{open ? "Hide signup responses" : "View signup responses"}</button>
      {open && <div className="mt-2 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-xs text-slate-500">Private responses for current community admins.</p>
        {pending && <p role="status" className="text-sm">Loading responses...</p>}
        <FormError message={error} />
        {error && <button type="button" disabled={pending} onClick={() => void load()} className="text-sm font-medium text-indigo-700">Try again</button>}
        {!pending && !error && responses.length===0 && <p className="text-sm text-slate-500">No signup responses yet.</p>}
        {responses.map(response => <article key={response.user_id} className="space-y-2 border-t border-slate-200 pt-3">
          <h4 className="text-sm font-semibold">{response.profile?.full_name ?? "Community member"}</h4>
          <dl className="space-y-2">{(event.signup_questions ?? []).map(q => <div key={q.id}><dt className="text-xs font-medium text-slate-500">{q.label}</dt><dd className="whitespace-pre-wrap break-words text-sm text-slate-700">{response.answers[q.id] || "No answer"}</dd></div>)}</dl>
        </article>)}
        {next && <button type="button" disabled={pending} onClick={() => void load(true)} className="text-sm font-medium text-indigo-700 disabled:opacity-50">Load more responses</button>}
      </div>}
    </div>
  );
}
