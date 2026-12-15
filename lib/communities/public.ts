import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import type { Category, Community } from "./shared";

// Shared caches must never use the cookie-bearing server client. These reads
// run as an anonymous visitor, with RLS and the explicit approved filter.
function publicClient(url: string, key: string) {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function settings(): [string, string] {
  return [process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!];
}

const categories = unstable_cache(async (url: string, key: string): Promise<Category[]> => {
  const { data, error } = await publicClient(url, key).from("categories")
    .select("slug, name, emoji").order("sort_order");
  if (error) throw new Error("Community information is temporarily unavailable. Please try again.");
  return data ?? [];
}, ["public-categories-v1"], { revalidate: 3600 });

const directory = unstable_cache(async (
  url: string, key: string, sort: "popular" | "recent", limit: number,
): Promise<Community[]> => {
  let request = publicClient(url, key).from("communities").select("*").eq("status", "approved");
  if (sort === "popular") request = request.order("member_count", { ascending: false });
  const { data, error } = await request.order("created_at", { ascending: false }).limit(limit);
  if (error) throw new Error("Community information is temporarily unavailable. Please try again.");
  return data ?? [];
}, ["public-community-directory-v1"], {
  revalidate: 60,
  tags: ["public-community-directory"],
});

// Include project settings in the cache arguments: switching Supabase projects
// must not reuse entries from the previous database across deployments.
export const getCategories = cache(function getCategories() {
  return categories(...settings());
});

export function getPopularCommunities(limit = 6) {
  return directory(...settings(), "popular", limit);
}

export function getRecentCommunities(limit = 6) {
  return directory(...settings(), "recent", limit);
}
