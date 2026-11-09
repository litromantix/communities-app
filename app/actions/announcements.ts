"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";
import { validateAnnouncement } from "@/lib/announcements/shared";

export type AnnouncementState = { error?: string; published?: boolean };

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
