import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { getCourses } from "@/lib/courses";
import { courseLabel } from "@/lib/courses/shared";

export const metadata: Metadata = { title: "Courses | Bilkent Comms" };
export default async function CoursesPage({ searchParams }: PageProps<"/courses">) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.slice(0,40) : "";
  const mine = params.mine === "1";
  const [profile, listing] = await Promise.all([getCurrentProfile(), getCourses(query, mine)]);
  if (!profile) redirect("/login?next=/courses");
  const { courses, joined, error } = listing;
  const filter = (personal: boolean) => `/courses?${new URLSearchParams({ ...(query ? {q:query} : {}), ...(personal ? {mine:"1"} : {}) })}`;
  return <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
    <div className="flex flex-wrap items-start justify-between gap-5">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">Learn together</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Courses &amp; exam scores</h1><p className="mt-3 max-w-2xl leading-relaxed text-slate-500 dark:text-slate-400">Find your course, semester, and section. Join classmates and choose whether to share your exam scores with your name.</p></div>
      <Link href="/courses/new" className="rounded-xl bg-slate-900 dark:bg-indigo-600 px-5 py-3 text-sm font-semibold text-white dark:hover:bg-indigo-700">Create course space</Link>
    </div>
    <div className="mt-7 rounded-2xl border border-indigo-100 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/60 p-5 text-sm leading-relaxed text-indigo-950 dark:text-indigo-100">Scores are voluntary and self-reported. Only members of a course space can see its scores, but any student at your university can join. Enrollment and grades are not verified by Bilkent.</div>
    <Form action="/courses" className="mt-7 flex flex-wrap gap-3">
      {mine && <input type="hidden" name="mine" value="1" />}
      <label className="min-w-0 flex-1"><span className="sr-only">Search course code</span><input type="search" name="q" maxLength={40} defaultValue={query} placeholder="Search course code, e.g. CS 101" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-base" /></label>
      <button className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white">Search</button>
    </Form>
    <nav aria-label="Course filters" className="mt-5 flex gap-2">
      {[false,true].map(personal => <Link key={String(personal)} href={filter(personal)} aria-current={mine === personal ? "page" : undefined} className={`rounded-xl px-4 py-3 text-sm font-medium ${mine === personal ? "bg-indigo-600 text-white" : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"}`}>{personal ? "My courses" : "All courses"}</Link>)}
    </nav>
    {error ? <p role="alert" className="mt-7 rounded-2xl bg-amber-50 dark:bg-amber-950 p-5 text-amber-900 dark:text-amber-200">{error}</p>
      : courses.length === 0 ? <div className="mt-8 rounded-3xl border border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 p-8 text-center"><h2 className="font-semibold">{mine ? "You haven't joined a matching course yet" : "No matching course spaces yet"}</h2><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Search using a course code, or create a space for your semester and section.</p></div>
      : <ul className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{courses.map(course => <li key={course.id}><Link href={`/courses/${course.id}`} className="block h-full rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 transition hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-md"><div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-xl bg-indigo-50 dark:bg-indigo-950 px-3 py-2 text-sm font-bold text-indigo-700 dark:text-indigo-300">{course.code}</span>{joined.includes(course.id) && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Joined</span>}</div><h2 className="mt-4 break-words text-lg font-semibold">{course.title}</h2><p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{courseLabel(course)}</p><p className="mt-5 text-sm font-medium text-indigo-600 dark:text-indigo-400">Open course &rarr;</p></Link></li>)}</ul>}
    {!error && courses.length === 60 && <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">Showing up to 60 course spaces. Search by code or choose My courses to narrow the list.</p>}
  </main>;
}
