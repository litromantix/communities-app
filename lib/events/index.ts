import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { CommunityEvent } from "./shared";

export async function getEvents(communityId: string): Promise<{ events: CommunityEvent[]; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_community_events", { target: communityId });
  if (error) {
    console.error("Failed to load community events:", error.code);
    return { events: [], error: "Events are temporarily unavailable. Please try again later." };
  }
  return { events: (data as CommunityEvent[] | null) ?? [] };
}
