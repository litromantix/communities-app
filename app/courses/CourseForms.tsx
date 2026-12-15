"use client";

import { useActionState, useState } from "react";
import { createCourse, changeCourseMembership, createCourseExam, saveCourseScore, type CourseState } from "@/app/actions/courses";
import { TERMS, formatScore, type CourseExam } from "@/lib/courses/shared";

const input = "mt-2 block w-full min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-3 text-base outline-none focus:ring-2 focus:ring-indigo-500";
const button = "rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50";
function Status({ state, success }: { state: CourseState; success: string }) {
  return state.error ? <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{state.error}</p>
    : state.saved ? <p role="status" className="mt-3 text-sm text-emerald-800 dark:text-emerald-200">{success}</p> : null;
}

export function CreateCourseForm({ year, term }: { year: number; term: string }) {
  const [state, action, pending] = useActionState(createCourse, {});
  return <form action={action} className="space-y-5">
    <fieldset disabled={pending} className="space-y-5 disabled:opacity-60">
      <label className="block text-sm font-medium">Course code<input className={input} name="code" required maxLength={20} placeholder="CS 101" defaultValue={state.values?.code} autoCapitalize="characters" /></label>
      <label className="block text-sm font-medium">Course title<input className={input} name="title" required minLength={3} maxLength={120} placeholder="Algorithms and Programming I" defaultValue={state.values?.title} /></label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium">Semester<select className={input} name="term" defaultValue={state.values?.term ?? term}>{TERMS.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select></label>
        <label className="block text-sm font-medium">Year<input className={input} type="number" name="year" min={2020} max={2100} required defaultValue={state.values?.year ?? year} /></label>
      </div>
      <label className="block text-sm font-medium">Section <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span><input className={input} name="section" maxLength={16} placeholder="1" defaultValue={state.values?.section} /><span className="mt-2 block text-xs font-normal leading-relaxed text-slate-500 dark:text-slate-400">Leave blank for a space covering all sections. Use the same section label as your classmates.</span></label>
      <p className="rounded-xl bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">This is a student-created course space. Creating it also joins you to it. Adding a course does not share any score.</p>
      <button className={button} type="submit">{pending ? "Creating..." : "Create course space"}</button>
    </fieldset>
    <Status state={state} success="Course created." />
  </form>;
}

export function CourseMembership({ spaceId, joined }: { spaceId: string; joined: boolean }) {
  const [state, action, pending] = useActionState(changeCourseMembership.bind(null,spaceId,joined), {});
  if (!joined) return <form action={action}>
    <button className={button} disabled={pending}>{pending ? "Joining..." : "Join course space"}</button>
    <Status state={state} success="You joined this course." />
  </form>;
  return <details className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-sm">
    <summary className="cursor-pointer font-medium text-slate-600 dark:text-slate-300">Leave course space</summary>
    <form action={action} className="mt-4 space-y-4">
      <p className="leading-relaxed text-slate-600 dark:text-slate-300">Leaving removes all your shared scores in this course and your access to its scoreboards. Exams you added remain for classmates.</p>
      <label className="flex items-start gap-3 leading-relaxed"><input className="mt-1 h-4 w-4 shrink-0" type="checkbox" name="confirmed" value="yes" required disabled={pending} />Remove my course membership and shared scores.</label>
      <button className="rounded-xl bg-red-600 px-4 py-3 font-semibold text-white disabled:opacity-50" disabled={pending}>{pending ? "Leaving..." : "Confirm leaving"}</button>
      <Status state={state} success="You left this course." />
    </form>
  </details>;
}

export function AddExamForm({ spaceId }: { spaceId: string }) {
  const [title, setTitle] = useState("");
  const [maximum, setMaximum] = useState("100");
  const [state, action, pending] = useActionState(async (previous: CourseState, data: FormData) => {
    const result = await createCourseExam(spaceId,previous,data);
    if (result.saved) setTitle("");
    return result;
  }, {});
  return <details className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
    <summary className="cursor-pointer font-semibold text-indigo-700 dark:text-indigo-300">Add an exam</summary>
    <form action={action} className="mt-4 space-y-4">
      <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">Check the existing exams first. Any course member can add one. The name and maximum cannot be edited, so agree on the correct exam and marking scale before adding it.</p>
      <fieldset disabled={pending} className="space-y-4 disabled:opacity-60">
        <label className="block text-sm font-medium">Exam name<input className={input} name="title" required minLength={2} maxLength={100} placeholder="Midterm 1" value={title} onChange={event => setTitle(event.target.value)} /></label>
        <label className="block text-sm font-medium">Maximum possible score<input className={input} type="number" name="maximum" min="0.01" max="10000" step="0.01" required value={maximum} onChange={event => setMaximum(event.target.value)} /></label>
        <button className={button}>{pending ? "Adding..." : "Add exam"}</button>
      </fieldset>
      <Status state={state} success="Exam added. Select it to share your score." />
    </form>
  </details>;
}

export function ShareScoreForm({ spaceId, exam }: { spaceId: string; exam: CourseExam }) {
  const [score, setScore] = useState(exam.my_score === null ? "" : String(exam.my_score));
  const [state, action, pending] = useActionState(saveCourseScore.bind(null,spaceId,exam.id), {});
  return <form action={action} className="space-y-4">
    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{exam.my_score === null ? "You haven't shared a score for this exam." : `Your current shared score is ${formatScore(exam.my_score)} / ${formatScore(exam.max_score)}.`}</p>
    <fieldset disabled={pending} className="space-y-4 disabled:opacity-60">
      <label className="block text-sm font-medium">Your score <span className="font-normal text-slate-500 dark:text-slate-400">(out of {formatScore(exam.max_score)})</span><input className={input} type="number" name="score" min="0" max={exam.max_score} step="0.01" required value={score} onChange={event => setScore(event.target.value)} /></label>
      <label className="flex items-start gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200"><input type="checkbox" name="confirmed" value="yes" required className="mt-1 h-4 w-4 shrink-0" />I want to share this score with my profile name. Everyone who joins this course space can see it.</label>
      <button className={button}>{pending ? "Saving..." : exam.my_score === null ? "Share my score" : "Update my shared score"}</button>
    </fieldset>
    <Status state={state} success="Your shared score was saved." />
  </form>;
}

export function WithdrawScoreForm({ spaceId, examId }: { spaceId: string; examId: string }) {
  const [state, action, pending] = useActionState(saveCourseScore.bind(null,spaceId,examId), {});
  return <details className="mt-5 border-t border-slate-100 dark:border-slate-800 pt-4 text-sm">
    <summary className="cursor-pointer font-medium text-slate-600 dark:text-slate-300">Remove my shared score</summary>
    <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="intent" value="withdraw" />
      <label className="flex items-start gap-3 leading-relaxed"><input type="checkbox" name="confirmed" value="yes" required disabled={pending} className="mt-1 h-4 w-4 shrink-0" />Remove my score from this exam&apos;s scoreboard and average.</label>
      <button className="rounded-xl border border-red-200 dark:border-red-800 px-4 py-3 font-semibold text-red-700 dark:text-red-300 disabled:opacity-50" disabled={pending}>{pending ? "Removing..." : "Remove score"}</button>
      <Status state={state} success="Your shared score was removed." />
    </form>
  </details>;
}
