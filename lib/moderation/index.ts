import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Community } from "@/lib/communities/shared";
import { MODERATION_PAGE_SIZE, type ModerationEntry } from "./shared";

export async function getModerationCommunities(query: string, status: "approved" | "suspended" | null, page: number): Promise<{
  communities: Community[]; count: number; error?: string;
}> {
  const client = await createClient();
  let request = client.from("communities").select("*", { count: "exact" })
    .in("status", status ? [status] : ["approved", "suspended"]);
  if (query) request = request.ilike("name", `%${query}%`);
  const start = (page - 1) * MODERATION_PAGE_SIZE;
  const { data, count, error } = await request.order("status", { ascending: false })
    .order("updated_at", { ascending: false }).order("id")
    .range(start, start + MODERATION_PAGE_SIZE - 1);
  if (error) return { communities: [], count: 0, error: "Community moderation could not be loaded. Refresh and try again." };
  return { communities: (data as Community[] | null) ?? [], count: count ?? 0 };
}

export async function getModerationHistory(communityId: string): Promise<{ entries: ModerationEntry[]; error?: string }> {
  const client = await createClient();
  const { data, error } = await client.from("community_moderation_log")
    .select("id, decision, reason, performed_at, actor:profiles!community_moderation_log_performed_by_fkey(full_name)")
    .eq("community_id", communityId).order("performed_at", { ascending: false })
    .order("id", { ascending: false }).limit(50)
    .overrideTypes<ModerationEntry[], { merge: false }>();
  if (error) return { entries: [], error: "Moderation history could not be loaded. Refresh and try again." };
  return { entries: data ?? [] };
}
