"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";

export type AdminTransferState = { error?: string };

export async function transferCommunityAdmin(
  communityId: string,
  _previous: AdminTransferState,
  formData: FormData,
): Promise<AdminTransferState> {
  const newAdmin = String(formData.get("newAdmin") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(newAdmin)) {
    return { error: "Choose an existing member to become admin." };
  }
  if (formData.get("confirmed") !== "yes") {
    return { error: "Confirm that you understand you will lose admin access." };
  }
  const profile = await getCurrentProfile();
  if (!profile) return { error: "You're signed out. Please log in again." };
  if (newAdmin === profile.id) return { error: "Choose another member, not yourself." };

  const supabase = await createClient();
  // The database locks the memberships and checks the current role/status.
  // Never trust the picker or any caller-supplied current-admin identity.
  const { error } = await supabase.rpc("transfer_community_admin", {
    target_community: communityId,
    new_admin: newAdmin,
  });
  if (error) {
    if (error.code === "42501") return { error: "Only the current community admin can transfer admin access." };
    if (error.code === "22023") return { error: "That person is no longer an eligible member. Refresh and choose another member." };
    if (error.code === "55000" || error.code === "P0002") return { error: "This community is no longer available for admin transfer." };
    return { error: "Couldn't transfer admin access. Refresh the community page to check the current admin before trying again." };
  }

  revalidatePath(`/communities/${communityId}`);
  revalidatePath(`/communities/${communityId}/settings`);
  revalidatePath("/profile");
  redirect(`/communities/${communityId}?adminTransferred=1`);
}
