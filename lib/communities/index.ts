import { createClient } from "@/lib/supabase/server";
import { cache } from "react";
import type { Category, Community, CommunityRole, Member, AdminTransferCandidate } from "./shared";

// Data access for communities (server only). Shared types and helpers that
// client components can also use live in ./shared.
export * from "./shared";

function requireReadable(error: { code?: string } | null) {
  if (error) throw new Error("Community information is temporarily unavailable. Please try again.");
}

export async function getCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("slug, name, emoji")
    .order("sort_order");
  requireReadable(error);
  return data ?? [];
}

export async function getPopularCommunities(limit = 6): Promise<Community[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("communities")
    .select("*")
    .eq("status", "approved")
    .order("member_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  requireReadable(error);
  return data ?? [];
}

export async function getRecentCommunities(limit = 6): Promise<Community[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("communities")
    .select("*")
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(limit);
  requireReadable(error);
  return data ?? [];
}

export async function searchCommunities(
  query: string,
  category: string | null,
): Promise<Community[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_communities", {
    query,
    category_slug: category,
  });
  requireReadable(error);
  return data ?? [];
}

export type CommunityDetails = Community & {
  creator: { id: string; full_name: string } | null;
};

// Returns null if it doesn't exist or the viewer isn't allowed to see it.
// Metadata and page content share this read within one render request only.
export const getCommunity = cache(async (id: string): Promise<CommunityDetails | null> => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("communities")
    .select("*, creator:profiles!communities_created_by_fkey(id, full_name)")
    .eq("id", id)
    .maybeSingle();
  requireReadable(error);
  return data as CommunityDetails | null;
});

export async function getMyCommunityRequests(userId: string): Promise<Community[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("communities")
    .select("*")
    .eq("created_by", userId)
    .order("created_at", { ascending: false });
  requireReadable(error);
  return data ?? [];
}

export type PendingCommunity = Community & {
  creator: { full_name: string } | null;
};

export async function getPendingCommunities(): Promise<PendingCommunity[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("communities")
    .select("*, creator:profiles!communities_created_by_fkey(full_name)")
    .eq("status", "pending")
    .order("created_at");
  requireReadable(error);
  return (data as PendingCommunity[] | null) ?? [];
}

// The viewer's role in a community, or null if they aren't a member.
export async function getMyRole(
  communityId: string,
  userId: string,
): Promise<CommunityRole | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_members")
    .select("role")
    .eq("community_id", communityId)
    .eq("user_id", userId)
    .maybeSingle();
  requireReadable(error);
  return (data?.role as CommunityRole | undefined) ?? null;
}

// Admins first, then everyone else in the order they joined.
export async function getMembers(communityId: string): Promise<Member[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_members")
    .select("role, joined_at, profile:profiles(id, full_name, department)")
    .eq("community_id", communityId)
    .order("role")
    .order("joined_at");
  requireReadable(error);
  return (data as Member[] | null) ?? [];
}

// Approved and suspended communities the user belongs to.
export async function getJoinedCommunities(userId: string): Promise<Community[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_members")
    .select("joined_at, community:communities!inner(*)")
    .eq("user_id", userId)
    .in("community.status", ["approved", "suspended"])
    .order("joined_at", { ascending: false });
  requireReadable(error);
  return (data ?? []).map((row) => row.community as unknown as Community);
}

export async function getAdminTransferCandidates(communityId: string): Promise<{
  candidates: AdminTransferCandidate[];
  error?: string;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("community_members")
    .select("user_id, profile:profiles(full_name, department)")
    .eq("community_id", communityId)
    .eq("role", "member")
    .order("joined_at")
    .overrideTypes<Array<{
      user_id: string;
      profile: { full_name: string; department: string | null } | null;
    }>, { merge: false }>();
  if (error) return { candidates: [], error: "Couldn't load eligible members. Refresh before transferring admin access." };
  return {
    candidates: (data ?? []).flatMap((row) => row.profile
      ? [{ id: row.user_id, full_name: row.profile.full_name, department: row.profile.department }]
      : []),
  };
}
