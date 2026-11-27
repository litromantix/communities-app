"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";
import { validateEvent } from "@/lib/events/shared";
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
  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };
  const supabase = await createClient();
  const content = { title: values.title, description: values.description, location: values.location, starts_at: validation.startsAt! };
  // RLS checks current community-admin membership and event time/status.
  const query = eventId
    ? supabase.from("community_events").update(content).eq("community_id", communityId).eq("id", eventId)
    : supabase.from("community_events").insert({ ...content, community_id: communityId, created_by: profile.id });
  const { data, error } = await query.select("id").maybeSingle();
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

export async function setEventRsvp(communityId: string, eventId: string, going: boolean): Promise<EventState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };
  const supabase = await createClient();
  if (going) {
    const { error } = await supabase.from("community_event_rsvps").insert({ event_id: eventId, community_id: communityId, user_id: profile.id });
    // A duplicate RSVP is harmless. RLS and FKs validate membership and event.
    if (error && error.code !== "23505") return { error: "Couldn't mark you as going. Join the community first and check that the event is still upcoming and active." };
  } else {
    const { error } = await supabase.from("community_event_rsvps").delete()
      .eq("community_id", communityId).eq("event_id", eventId).eq("user_id", profile.id);
    if (error) return { error: "Couldn't cancel your attendance. Please try again." };
  }
  revalidatePath(`/communities/${communityId}`);
  return { saved: true };
}
