import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { getCourse, getCourseExams, getSharedScores } from "@/lib/courses";
import { courseLabel, formatScore, isUuid } from "@/lib/courses/shared";
import { AddExamForm, CourseMembership, ShareScoreForm, WithdrawScoreForm } from "../CourseForms";

export const metadata: Metadata = { title: "Course scores | Bilkent Comms" };
export default async function CoursePage({ params, searchParams }: PageProps<"/courses/[id]">) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/login?next=${encodeURIComponent(`/courses/${id}`)}`);
  const { course, joined } = await getCourse(id);
  if (!course) notFound();
  const query = await searchParams;
  const { exams, error } = joined ? await getCourseExams(id) : { exams: [], error: undefined };
  const selectedId = typeof query.exam === "string" ? query.exam : null;
  const exam = selectedId ? exams.find(item => item.id === selectedId) : exams[0];
  const after = typeof query.after === "string" ? query.after : null;
  const scores = joined && exam ? await getSharedScores(id,exam.id,after) : null;
  const examLink = (examId: string) => `/courses/${id}?exam=${examId}`;
  return <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
    <Link href="/courses" className="text-sm font-medium text-indigo-600 dark:text-indigo-400">&larr; Back to courses</Link>
    <div className="mt-6 rounded-3xl border border-indigo-100 dark:border-indigo-900 bg-gradient-to-br from-indigo-50 dark:from-indigo-950 to-white dark:to-slate-900 p-6 sm:p-8">
      <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{course.code} <span className="font-normal text-slate-500 dark:text-slate-400">· {courseLabel(course)}</span></p>
      <h1 className="mt-3 break-words text-3xl font-bold tracking-tight sm:text-4xl">{course.title}</h1>
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">Share only your own exam scores. Your profile name appears next to every score you submit. Everyone who joins this space can read them; actual enrollment and scores are not verified by Bilkent. Sharing is optional and you can remove your scores.</p>
      {!joined && <div className="mt-6"><CourseMembership spaceId={id} joined={false} /></div>}
    </div>
    {!joined ? <section className="mt-7 rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 p-7 text-center"><h2 className="text-lg font-semibold">Join to view exams and shared scores</h2><p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Joining alone does not share a score. Only enter a score if you want classmates to see it with your name.</p></section>
      : <div className="mt-7 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <aside className="min-w-0 space-y-5">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5"><h2 className="text-lg font-semibold">Exams</h2>
            {error ? <p role="alert" className="mt-3 text-sm text-amber-800 dark:text-amber-200">{error}</p> : exams.length === 0 ? <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">No exams yet. Add the exam name and its maximum score to get started.</p>
              : <nav aria-label="Course exams" className="mt-4 space-y-2">{exams.map(item => <Link key={item.id} href={examLink(item.id)} aria-current={exam?.id === item.id ? "page" : undefined} className={`block break-words rounded-xl px-4 py-3 text-sm ${exam?.id === item.id ? "bg-indigo-50 dark:bg-indigo-950 font-semibold text-indigo-700 dark:text-indigo-300" : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-950"}`}>{item.title}<span className="mt-1 block text-xs font-normal">Out of {formatScore(item.max_score)} · {item.shared_count} shared</span></Link>)}</nav>}
          </section>
          {!error && <AddExamForm spaceId={id} />}
          <CourseMembership spaceId={id} joined />
        </aside>
        <div className="min-w-0 space-y-6">
          {!error && selectedId && (!isUuid(selectedId) || !exam) && <p role="alert" className="rounded-2xl bg-amber-50 dark:bg-amber-950 p-5 text-sm text-amber-900 dark:text-amber-200">This exam is not available in this course. Choose one from the exam list.</p>}
          {exam && <>
            <section className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-7">
              <h2 className="break-words text-2xl font-bold">{exam.title}</h2><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Maximum: {formatScore(exam.max_score)} points</p>
              <div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-slate-50 dark:bg-slate-950 p-4"><p className="text-2xl font-bold">{exam.shared_count}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Scores voluntarily shared</p></div><div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950 p-4"><p className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">{exam.average_score === null ? "—" : formatScore(exam.average_score)}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Average of shared scores</p></div></div>
              <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">This is a self-reported sample, not the official class average.</p>
            </section>
            <section className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-7"><h2 className="mb-4 text-lg font-semibold">Your score</h2><ShareScoreForm key={`${exam.id}:${exam.my_score}`} spaceId={id} exam={exam} />{exam.my_score !== null && <WithdrawScoreForm spaceId={id} examId={exam.id} />}</section>
            <section className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-7"><h2 className="text-lg font-semibold">Shared scores</h2>
              {scores?.error ? <p role="alert" className="mt-4 text-sm text-amber-800 dark:text-amber-200">{scores.error}</p> : <>
                {after && <Link href={examLink(exam.id)} className="mt-3 inline-block text-sm text-indigo-600 dark:text-indigo-400">Back to first scores</Link>}
                {!scores?.scores.length ? <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{after ? "No more shared scores." : "No one has shared a score for this exam yet."}</p>
                  : <table className="mt-5 w-full table-fixed text-left text-sm"><caption className="sr-only">Voluntarily shared named scores for {exam.title}</caption><thead><tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"><th className="w-3/5 pb-3 pr-3 font-medium">Student</th><th className="pb-3 font-medium">Score</th></tr></thead><tbody>{scores.scores.map(row => <tr key={row.user_id} className="border-b border-slate-100 dark:border-slate-800 last:border-0"><td className="break-words py-4 pr-3 font-medium">{row.student?.full_name ?? "Student"}{row.user_id === profile.id && <span className="ml-2 text-xs text-indigo-600 dark:text-indigo-400">You</span>}</td><td className="py-4 tabular-nums">{formatScore(row.score)} / {formatScore(exam.max_score)}</td></tr>)}</tbody></table>}
                {scores?.next && <Link href={`${examLink(exam.id)}&after=${scores.next}`} className="mt-5 inline-block rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm font-medium text-indigo-600 dark:text-indigo-400">More shared scores</Link>}
              </>}
            </section>
          </>}
        </div>
      </div>}
  </main>;
}
