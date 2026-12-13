"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { isUuid, parseScore, readCourseValues, validateCourse, type CourseValues } from "@/lib/courses/shared";

export type CourseState = { error?: string; saved?: boolean; values?: CourseValues };

export async function createCourse(_previous: CourseState, data: FormData): Promise<CourseState> {
  const values = readCourseValues(data);
  const invalid = validateCourse(values);
  if (invalid) return { error: invalid, values };
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Please log in again.", values };
  const client = await createClient();
  const result = await client.rpc("create_course_space", { course_code: values.code, course_title: values.title,
    course_year: Number(values.year), course_term: values.term, course_section: values.section });
  if (result.error || typeof result.data !== "string" || !isUuid(result.data)) return {
    error: result.error?.code === "23505" ? "This course, semester, and section already exist. Find it in Courses and join it." : "Couldn't create the course space. Please try again.", values,
  };
  revalidatePath("/courses");
  redirect(`/courses/${result.data}`);
}

export async function changeCourseMembership(spaceId: string, leave: boolean, _previous: CourseState, data: FormData): Promise<CourseState> {
  if (!isUuid(spaceId) || typeof leave !== "boolean") return { error: "Choose a valid course." };
  if (leave && data.get("confirmed") !== "yes") return { error: "Confirm leaving and withdrawing your shared scores." };
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Please log in again." };
  const client = await createClient();
  if (leave) {
    const { data: removed, error } = await client.from("course_members").delete().eq("space_id",spaceId).eq("user_id",profile.id).select("space_id");
    if (error || !removed?.length) return { error: "Couldn't leave this course. Refresh and try again." };
  } else {
    const { error } = await client.rpc("join_course_space", { target: spaceId });
    if (error) return { error: "Couldn't join this course. Check that it belongs to your university." };
  }
  revalidatePath(`/courses/${spaceId}`);
  revalidatePath("/courses");
  return { saved: true };
}

export async function createCourseExam(spaceId: string, _previous: CourseState, data: FormData): Promise<CourseState> {
  const title = String(data.get("title") ?? "").trim();
  const maximum = parseScore(String(data.get("maximum") ?? ""));
  if (!isUuid(spaceId) || title.length < 2 || title.length > 100 || /[\u0000-\u001f\u007f]/.test(title) || maximum === null || maximum <= 0) return { error: "Enter a single-line exam name of 2–100 characters and a positive maximum score up to 10,000 (at most two decimals)." };
  if (!await getCurrentProfile()) return { error: "Please log in again." };
  const client = await createClient();
  const { error } = await client.rpc("create_course_exam", { target: spaceId, exam_title: title, maximum });
  if (error) return { error: error.code === "23505" ? "An exam with this name already exists in this course." : "Couldn't add this exam. Check your course membership and try again. Each course supports up to 100 exams." };
  revalidatePath(`/courses/${spaceId}`);
  return { saved: true };
}

export async function saveCourseScore(spaceId: string, examId: string, _previous: CourseState, data: FormData): Promise<CourseState> {
  const withdraw = data.get("intent") === "withdraw";
  const score = withdraw ? null : parseScore(String(data.get("score") ?? ""));
  if (!isUuid(spaceId) || !isUuid(examId) || (!withdraw && score === null)) return { error: "Enter a valid exam score with at most two decimal places." };
  if (data.get("confirmed") !== "yes") return { error: withdraw ? "Confirm removing your shared score." : "Confirm that your score will be shared with your name." };
  if (!await getCurrentProfile()) return { error: "Please log in again." };
  const client = await createClient();
  const { error } = await client.rpc("save_course_score", { target_space: spaceId, target_exam: examId, submitted_score: score, share_confirmed: !withdraw });
  if (error) return { error: "Couldn't save this change. Check your course membership and that the score is between zero and the exam maximum." };
  revalidatePath(`/courses/${spaceId}`);
  return { saved: true };
}
