import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Announcement } from "./shared";

export const ANNOUNCEMENT_FEED_LIMIT = 20;

export async function getAnnouncements(communityId: string): Promise<{
  announcements: Announcement[];
  error?: string;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_announcements")
    .select("id, title, body, created_at, updated_at, author:profiles!community_announcements_author_id_fkey(full_name)")
    .eq("community_id", communityId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(ANNOUNCEMENT_FEED_LIMIT)
    // The foreign key embeds one author, not an array. Supply the relation
    // shape explicitly until the project has generated Supabase schema types.
    .overrideTypes<Announcement[], { merge: false }>();

  if (error) {
    console.error("Failed to load community announcements:", error.code);
    return {
      announcements: [],
      error: "Announcements are temporarily unavailable. Please try again later.",
    };
  }
  return { announcements: data ?? [] };
}
