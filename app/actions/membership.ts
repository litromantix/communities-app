"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";

export type MembershipState = { error?: string };

export async function joinCommunity(
  communityId: string,
): Promise<MembershipState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("community_members")
    .insert({ community_id: communityId, user_id: profile.id });

  // 23505: already a member (e.g. double click), which is fine.
  if (error && error.code !== "23505") {
    return { error: "You can't join this community right now." };
  }

  revalidatePath(`/communities/${communityId}`);
  revalidatePath("/profile");
  updateTag("public-community-directory");
  revalidatePath("/");
  revalidatePath("/communities");
  return {};
}

export async function leaveCommunity(
  communityId: string,
): Promise<MembershipState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_members")
    .delete()
    .eq("community_id", communityId)
    .eq("user_id", profile.id)
    .select("user_id");

  // Row-level security silently skips rows it doesn't allow, so check the count.
  if (error || !data?.length) {
    return { error: "You can't leave this community right now." };
  }

  revalidatePath(`/communities/${communityId}`);
  revalidatePath("/profile");
  updateTag("public-community-directory");
  revalidatePath("/");
  revalidatePath("/communities");
  return {};
}
