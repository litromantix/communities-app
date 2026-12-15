import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isUuid, normalizeCourseCode, type CourseSpace, type CourseExam, type SharedScore } from "./shared";

export async function getCourses(query = "", mine = false): Promise<{ courses: CourseSpace[]; joined: string[]; error?: string }> {
  const client = await createClient();
  let request = client.from("course_spaces").select("id,code,title,academic_year,term,section,created_at");
  if (query.trim()) request = request.ilike("code", `%${normalizeCourseCode(query).slice(0,40)}%`);
  const memberships = client.from("course_members").select("space_id");
  // All-courses reads do not depend on membership IDs. Start both HTTP reads
  // together; only the personal filter needs to wait before filtering spaces.
  const readSpaces = () => request.order("created_at", { ascending: false }).order("id").limit(60);
  const [membership, spaces] = mine
    ? await (async () => {
      const membership = await memberships;
      const joined = (membership.data ?? []).map(row => row.space_id as string);
      if (membership.error || !joined.length) return [membership, { data: [], error: null }] as const;
      request = request.in("id", joined);
      return [membership, await readSpaces()] as const;
    })()
    : await Promise.all([memberships, readSpaces()]);
  if (membership.error) return { courses: [], joined: [], error: "Couldn't load courses. Please try again." };
  const joined = (membership.data ?? []).map(row => row.space_id as string);
  const { data, error } = spaces;
  return { courses: (data as CourseSpace[] | null) ?? [], joined, ...(error ? { error: "Couldn't load courses. Please try again." } : {}) };
}

export async function getCourse(id: string): Promise<{ course: CourseSpace | null; joined: boolean }> {
  if (!isUuid(id)) return { course: null, joined: false };
  const client = await createClient();
  const [space, membership] = await Promise.all([
    client.from("course_spaces").select("id,code,title,academic_year,term,section,created_at").eq("id",id).maybeSingle(),
    client.from("course_members").select("space_id").eq("space_id",id).maybeSingle(),
  ]);
  if (space.error || membership.error) throw new Error("Course information is temporarily unavailable. Please try again.");
  return { course: space.data as CourseSpace | null, joined: Boolean(membership.data) };
}

export async function getCourseExams(id: string): Promise<{ exams: CourseExam[]; error?: string }> {
  const client = await createClient();
  const { data, error } = await client.rpc("list_course_exams", { target: id });
  return { exams: (data as CourseExam[] | null) ?? [], ...(error ? { error: "Couldn't load exams. Refresh to check your course access." } : {}) };
}

export async function getSharedScores(spaceId: string, examId: string, after: string | null): Promise<{ scores: SharedScore[]; next: string | null; error?: string }> {
  if (after && !isUuid(after)) return { scores: [], next: null, error: "Invalid score-page link. Open the exam again." };
  const client = await createClient();
  let request = client.from("course_scores").select("user_id,score,updated_at,student:profiles!course_scores_user_id_fkey(full_name)")
    .eq("space_id",spaceId).eq("exam_id",examId).order("user_id").limit(51);
  if (after) request = request.gt("user_id",after);
  const { data, error } = await request.overrideTypes<SharedScore[], { merge: false }>();
  if (error) return { scores: [], next: null, error: "Couldn't load shared scores. Please try again." };
  const rows = data ?? [];
  const scores = rows.slice(0,50);
  return { scores, next: rows.length > 50 ? scores[49].user_id : null };
}
