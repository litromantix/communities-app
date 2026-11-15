"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";
import { validateAnnouncement } from "@/lib/announcements/shared";

export type AnnouncementState = { error?: string; published?: boolean; updated?: boolean; deleted?: boolean };

export async function publishAnnouncement(
  communityId: string,
  formData: FormData,
): Promise<AnnouncementState> {
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const validationError = validateAnnouncement(title, body);
  if (validationError) return { error: validationError };

  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };

  // RLS checks the caller's community-admin role and approved status on every
  // insert, including direct API requests. Platform-admin status is unrelated.
  const supabase = await createClient();
  const { error } = await supabase.from("community_announcements").insert({
    community_id: communityId,
    author_id: profile.id,
    title,
    body,
  });

  if (error) {
    if (error.code === "42501") {
      return { error: "Only community admins can publish in an approved community." };
    }
    return { error: "Couldn't publish your announcement. Your text is saved here; please try again." };
  }

  revalidatePath(`/communities/${communityId}`);
  return { published: true };
}

export async function updateAnnouncement(
  communityId: string,
  announcementId: string,
  formData: FormData,
): Promise<AnnouncementState> {
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const validationError = validateAnnouncement(title, body);
  if (validationError) return { error: validationError };

  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };

  const supabase = await createClient();
  // RLS checks the caller's admin membership, including direct API calls.
  // Both filters are required; a supplied ID cannot target another community.
  const { data, error } = await supabase.from("community_announcements")
    .update({ title, body })
    .eq("community_id", communityId)
    .eq("id", announcementId)
    .select("id")
    .maybeSingle();

  if (error) return { error: "Couldn't save your changes. Your text is kept here; please try again." };
  // RLS may silently exclude unauthorized rows instead of returning an error.
  if (!data) return { error: "Announcement not found, or you no longer have permission to edit it." };

  revalidatePath(`/communities/${communityId}`);
  return { updated: true };
}

export async function deleteAnnouncement(
  communityId: string,
  announcementId: string,
): Promise<AnnouncementState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("community_announcements")
    .delete()
    .eq("community_id", communityId)
    .eq("id", announcementId)
    .select("id")
    .maybeSingle();

  if (error) return { error: "Couldn't delete this announcement. Please try again." };
  if (!data) return { error: "Announcement not found, or you no longer have permission to delete it." };

  revalidatePath(`/communities/${communityId}`);
  return { deleted: true };
}
