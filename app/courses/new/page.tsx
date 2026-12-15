import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { CreateCourseForm } from "../CourseForms";

export const metadata: Metadata = { title: "Create course space | Bilkent Comms" };
export default async function NewCoursePage() {
  if (!await getCurrentProfile()) redirect("/login?next=/courses/new");
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", year: "numeric", month: "numeric" }).formatToParts(now);
  const year = Number(parts.find(part => part.type === "year")!.value);
  const month = Number(parts.find(part => part.type === "month")!.value);
  return <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
    <Link href="/courses" className="text-sm font-medium text-indigo-600 dark:text-indigo-400">&larr; Back to courses</Link>
    <h1 className="mt-6 text-3xl font-bold">Create a course space</h1>
    <p className="mt-4 leading-relaxed text-slate-500 dark:text-slate-400">Check that your course and section aren&apos;t already listed. Use the calendar year of the semester, such as Spring 2027. A course space is separate from a community and does not need community approval.</p>
    <div className="mt-7 rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-8"><CreateCourseForm year={year} term={month < 6 ? "spring" : month < 9 ? "summer" : "fall"} /></div>
  </main>;
}
