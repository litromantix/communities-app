"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";
import { isUuid } from "@/lib/governance/shared";

export type ModerationState = { error?: string; saved?: boolean };

export async function moderateCommunity(communityId: string, formData: FormData): Promise<ModerationState> {
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!isUuid(communityId) || !["suspend", "restore"].includes(decision) || reason.length < 10 || reason.length > 1000) {
    return { error: "Choose a valid community and action, with a reason of 10-1,000 characters." };
  }
  if (formData.get("confirmed") !== "yes") return { error: "Confirm the moderation action before continuing." };
  const profile = await getCurrentProfile();
  if (!profile?.is_platform_admin) return { error: "Only platform admins can suspend or restore communities." };

  const client = await createClient();
  const { error } = await client.rpc("moderate_community", {
    target_community: communityId, decision, explanation: reason,
  });
  if (error) {
    if (error.code === "42501") return { error: "Your platform admin access has changed. Please sign in again." };
    if (["55000", "P0002"].includes(error.code ?? "")) return { error: "This community's status has changed. Refresh before trying again." };
    return { error: "Couldn't save this moderation action. Refresh to check the current status before retrying." };
  }
  updateTag("public-community-directory");
  revalidatePath("/admin");
  revalidatePath(`/admin/communities/${communityId}`);
  revalidatePath(`/communities/${communityId}`);
  revalidatePath(`/communities/${communityId}/settings`);
  revalidatePath(`/communities/${communityId}/votes`);
  revalidatePath("/communities");
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { saved: true };
}
