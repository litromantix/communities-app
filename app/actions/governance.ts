"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";
import { isUuid } from "@/lib/governance/shared";
export type GovernanceState = { error?: string; saved?: boolean };

async function run(communityId: string, rpc: string, args: Record<string, unknown>, platformOnly = false): Promise<GovernanceState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };
  if (platformOnly && !profile.is_platform_admin) return { error: "Only platform admins can decide admin-removal requests." };
  const client = await createClient();
  const { error } = await client.rpc(rpc, args);
  if (error) {
    if (error.code === "42501") return { error: "You no longer have permission or voter eligibility for this action." };
    if (error.code === "55000" || error.code === "23505") return { error: "This proposal is closed, a cooldown applies, or the community is unavailable. Refresh to check its status." };
    if (error.code === "22023") return { error: "Check the details and current membership. Proposals need two eligible voters; removing an admin also needs an eligible replacement." };
    return { error: "Couldn't save this action. Refresh to check its current status before trying again." };
  }
  updateTag("public-community-directory");
  revalidatePath(`/communities/${communityId}`);
  revalidatePath(`/communities/${communityId}/votes`);
  revalidatePath("/profile");
  revalidatePath("/admin");
  revalidatePath("/", "layout");
  return { saved: true };
}

export async function proposeRemoval(communityId: string, data: FormData): Promise<GovernanceState> {
  const target = String(data.get("target") ?? "");
  const reason = String(data.get("reason") ?? "").trim();
  if (!isUuid(target) || reason.length < 20 || reason.length > 1000) return { error: "Choose a member and explain your reason in 20-1,000 characters." };
  if (data.get("confirmed") !== "yes") return { error: "Confirm that you want to open a removal proposal." };
  return run(communityId, "propose_member_removal", { target_community: communityId, target_member: target, explanation: reason });
}
export async function castRemovalVote(communityId: string, proposalId: string, choice: string): Promise<GovernanceState> {
  if (!isUuid(proposalId) || !["yes", "no"].includes(choice)) return { error: "Choose a valid proposal and vote." };
  return run(communityId, "cast_removal_vote", { proposal: proposalId, support_removal: choice === "yes" });
}
export async function respondToRemoval(communityId: string, proposalId: string, data: FormData): Promise<GovernanceState> {
  const statement = String(data.get("response") ?? "").trim();
  if (!isUuid(proposalId) || !statement || statement.length > 1000) return { error: "Write a response of 1-1,000 characters." };
  return run(communityId, "respond_to_removal", { proposal: proposalId, statement });
}
export async function finalizeRemovalVote(communityId: string, proposalId: string): Promise<GovernanceState> {
  if (!isUuid(proposalId)) return { error: "Invalid proposal." };
  return run(communityId, "finalize_removal_vote", { proposal: proposalId });
}
export async function reviewAdminRemoval(communityId: string, proposalId: string, data: FormData): Promise<GovernanceState> {
  const decision = String(data.get("decision") ?? "");
  const note = String(data.get("note") ?? "").trim();
  const replacement = String(data.get("replacement") ?? "");
  if (!isUuid(proposalId) || !["remove", "keep"].includes(decision) || note.length < 10 || note.length > 1000 || (replacement && !isUuid(replacement))) return { error: "Choose a decision and provide a review note of 10-1,000 characters." };
  if (data.get("confirmed") !== "yes") return { error: "Confirm your platform moderation decision." };
  return run(communityId, "review_admin_removal", { proposal: proposalId, remove_member: decision === "remove", replacement: replacement || null, note }, true);
}

export async function getReviewNotice(): Promise<{ count: number; unavailable: boolean }> {
  const profile = await getCurrentProfile();
  if (!profile?.is_platform_admin) return { count: 0, unavailable: false };
  const client = await createClient();
  const [communities, removals] = await Promise.all([
    client.from("communities").select("id", { count: "exact", head: true }).eq("status", "pending"),
    client.rpc("get_admin_removal_reviews"),
  ]);
  return {
    count: (communities.error ? 0 : communities.count ?? 0)
      + (removals.error ? 0 : Array.isArray(removals.data) ? removals.data.length : 0),
    unavailable: Boolean(communities.error || removals.error),
  };
}
