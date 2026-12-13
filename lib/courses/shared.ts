export const TERMS = ["spring", "summer", "fall"] as const;
export type CourseTerm = typeof TERMS[number];
export type CourseSpace = {
  id: string; code: string; title: string; academic_year: number;
  term: CourseTerm; section: string; created_at: string;
};
export type CourseExam = {
  id: string; title: string; max_score: number; shared_count: number;
  average_score: number | null; my_score: number | null;
};
export type SharedScore = {
  user_id: string; score: number; updated_at: string;
  student: { full_name: string } | null;
};
export const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const normalizeCourseCode = (value: string) => value.trim().toUpperCase().replace(/^([A-Z]{2,8})\s*([0-9]{2,4}[A-Z]?)$/, "$1 $2");
export const courseLabel = (course: Pick<CourseSpace, "academic_year" | "term" | "section">) =>
  `${course.term[0].toUpperCase()}${course.term.slice(1)} ${course.academic_year} · ${course.section ? `Section ${course.section}` : "All sections"}`;
export const formatScore = (value: number) => new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }).format(value);
export function parseScore(value: string): number | null {
  if (!/^\d{1,5}(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const score = Number(value);
  return Number.isFinite(score) && score >= 0 && score <= 10000 ? score : null;
}
export type CourseValues = { code: string; title: string; year: string; term: string; section: string };
export function readCourseValues(data: FormData): CourseValues {
  return { code: normalizeCourseCode(String(data.get("code") ?? "")), title: String(data.get("title") ?? "").trim(),
    year: String(data.get("year") ?? ""), term: String(data.get("term") ?? ""), section: String(data.get("section") ?? "").trim().toUpperCase() };
}
export function validateCourse(values: CourseValues): string | null {
  if (!/^[A-Z]{2,8} [0-9]{2,4}[A-Z]?$/.test(values.code)) return "Enter a course code such as CS 101 or GE 250.";
  if (values.title.length < 3 || values.title.length > 120 || /[\u0000-\u001f\u007f]/.test(values.title)) return "Course title must be 3–120 characters on one line.";
  if (!/^\d{4}$/.test(values.year) || Number(values.year) < 2020 || Number(values.year) > 2100) return "Choose a year between 2020 and 2100.";
  if (!TERMS.includes(values.term as CourseTerm)) return "Choose Spring, Summer, or Fall.";
  if (values.section && !/^[A-Z0-9][A-Z0-9 -]{0,15}$/.test(values.section)) return "Use up to 16 letters, numbers, spaces, or hyphens for the section.";
  return null;
}
