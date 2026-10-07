import { createClient } from "@/lib/supabase/server";
import type { Category, Community } from "./shared";

// Data access for communities (server only). Shared types and helpers that
// client components can also use live in ./shared.
export * from "./shared";

export async function getCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("categories")
    .select("slug, name, emoji")
    .order("sort_order");
  return data ?? [];
}

export async function getPopularCommunities(limit = 6): Promise<Community[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("communities")
    .select("*")
    .eq("status", "approved")
    .order("member_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function getRecentCommunities(limit = 6): Promise<Community[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("communities")
    .select("*")
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function searchCommunities(
  query: string,
  category: string | null,
): Promise<Community[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("search_communities", {
    query,
    category_slug: category,
  });
  return data ?? [];
}

export type CommunityDetails = Community & {
  creator: { id: string; full_name: string } | null;
};

// Returns null if it doesn't exist or the viewer isn't allowed to see it.
export async function getCommunity(id: string): Promise<CommunityDetails | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("communities")
    .select("*, creator:profiles!communities_created_by_fkey(id, full_name)")
    .eq("id", id)
    .maybeSingle();
  return data as CommunityDetails | null;
}

export async function getMyCommunityRequests(userId: string): Promise<Community[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("communities")
    .select("*")
    .eq("created_by", userId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export type PendingCommunity = Community & {
  creator: { full_name: string } | null;
};

export async function getPendingCommunities(): Promise<PendingCommunity[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("communities")
    .select("*, creator:profiles!communities_created_by_fkey(full_name)")
    .eq("status", "pending")
    .order("created_at");
  return (data as PendingCommunity[] | null) ?? [];
}
