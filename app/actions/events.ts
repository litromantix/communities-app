"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";
import { validateEvent, validEventQuestions, type EventSignupResponse } from "@/lib/events/shared";
export type EventState = { error?: string; saved?: boolean };

export async function saveEvent(communityId: string, eventId: string | null, formData: FormData): Promise<EventState> {
  const values = {
    title: String(formData.get("title") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    location: String(formData.get("location") ?? "").trim(),
    startsAt: String(formData.get("startsAt") ?? ""),
  };
  const validation = validateEvent(values);
  if (validation.error) return { error: validation.error };
  let questions: unknown;
  try { questions = JSON.parse(String(formData.get("signupQuestions") ?? "[]")); }
  catch { return { error: "Check your signup questions and try again." }; }
  if (!validEventQuestions(questions)) return { error: "Add up to 5 questions, each with a label of 1-160 characters." };
  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };
  const supabase = await createClient();
  const content = { title: values.title, description: values.description, location: values.location, starts_at: validation.startsAt!,
    signup_questions: questions.map(q => ({ id:q.id, label:q.label.trim(), required:q.required })) };
  // RLS checks current community-admin membership and event time/status.
  const query = eventId
    ? supabase.from("community_events").update(content).eq("community_id", communityId).eq("id", eventId)
    : supabase.from("community_events").insert({ ...content, community_id: communityId, created_by: profile.id });
  const { data, error } = await query.select("id").maybeSingle();
  if (error?.code === "55000") return { error: "Signup questions cannot change while people are going. Refresh to load the current form." };
  if (error || !data) return { error: "Couldn't save this event. Check your admin access and that the event is still upcoming and active." };
  revalidatePath(`/communities/${communityId}`);
  return { saved: true };
}

export async function cancelEvent(communityId: string, eventId: string): Promise<EventState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("community_events").update({ status: "cancelled" })
    .eq("community_id", communityId).eq("id", eventId).select("id").maybeSingle();
  if (error || !data) return { error: "Couldn't cancel this event. It may have started, been cancelled, or your admin access changed." };
  revalidatePath(`/communities/${communityId}`);
  return { saved: true };
}

export async function setEventRsvp(communityId: string, eventId: string, going: boolean, answers: Record<string,string> = {}): Promise<EventState> {
  if (!answers || typeof answers !== "object" || Array.isArray(answers) || Object.keys(answers).length>5
    || Object.values(answers).some(value => typeof value!=="string" || value.length>500)) return { error: "Answers must be text, up to 500 characters each." };
  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };
  const supabase = await createClient();
  if (going) {
    const { error } = await supabase.rpc("register_for_event", { target_event:eventId, responses:answers });
    if (error?.code === "22023") return { error: "Complete the required questions. If the form changed, refresh and try again." };
    if (error) return { error: "Couldn't mark you as going. Join the community first and check that the event is still upcoming and active." };
  } else {
    const { error } = await supabase.from("community_event_rsvps").delete()
      .eq("community_id", communityId).eq("event_id", eventId).eq("user_id", profile.id);
    if (error) return { error: "Couldn't cancel your attendance. Please try again." };
  }
  revalidatePath(`/communities/${communityId}`);
  return { saved: true };
}

export async function getEventSignupResponses(communityId: string, eventId: string, after: string | null = null): Promise<{
  responses: EventSignupResponse[]; next: string | null; error?: string;
}> {
  const fail = { responses: [], next: null, error: "Couldn't load responses. Check your community admin access and try again." };
  if (after && !/^[0-9a-f-]{36}$/i.test(after)) return fail;
  const profile = await getCurrentProfile();
  if (!profile) return fail;
  const client = await createClient();
  const allowed = await client.rpc("can_manage_community_announcements", { target:communityId });
  if (allowed.error || !allowed.data) return fail;
  let query = client.from("event_signup_answers").select("user_id, answers, profile:profiles(full_name)")
    .eq("community_id",communityId).eq("event_id",eventId).order("user_id").limit(51);
  if (after) query = query.gt("user_id",after);
  const { data,error } = await query.overrideTypes<EventSignupResponse[], { merge:false }>();
  if (error) return fail;
  const responses = (data ?? []).slice(0,50);
  return { responses, next:(data?.length ?? 0)>50 ? responses[49].user_id : null };
}
