"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";
import { readCommunityValues, validateCommunity, parseTags, type CommunityValues } from "@/lib/communities/shared";

export type CommunityFormState = {
  error?: string;
  saved?: boolean;
  values?: CommunityValues;
};
export type CreateCommunityState = CommunityFormState;

export async function createCommunity(
  _prev: CreateCommunityState,
  formData: FormData,
): Promise<CreateCommunityState> {
  const values = readCommunityValues(formData);
  const fail = (error: string) => ({ error, values });
  const validationError = validateCommunity(values);
  if (validationError) return fail(validationError);
  const tags = parseTags(values.tags);

  const profile = await getCurrentProfile();
  if (!profile) return fail("You're signed out. Please log in again.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("communities")
    .insert({
      name: values.name,
      description: values.description,
      category: values.category,
      tags,
      icon: values.icon,
      color: values.color,
      created_by: profile.id,
      university_id: profile.university_id,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return fail("A community with this name already exists.");
    if (error.code === "23503") return fail("Please choose a valid category.");
    return fail("Couldn't submit your request. Please try again.");
  }

  revalidatePath("/profile");
  redirect(`/communities/${data.id}`);
}

export async function reviewCommunity(formData: FormData) {
  const communityId = String(formData.get("communityId") ?? "");
  const approve = formData.get("decision") === "approve";
  const reason = String(formData.get("reason") ?? "");

  // The database function re-checks that the caller is a platform admin.
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_community", {
    community_id: communityId,
    approve,
    reason,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin");
  revalidatePath("/");
}


export async function updateCommunity(
  communityId: string,
  _previous: CommunityFormState,
  formData: FormData,
): Promise<CommunityFormState> {
  const values = readCommunityValues(formData);
  const fail = (error: string) => ({ error, values });
  const validationError = validateCommunity(values);
  if (validationError) return fail(validationError);
  const profile = await getCurrentProfile();
  if (!profile) return fail("You're signed out. Please log in again.");

  const supabase = await createClient();
  // The explicit field list and column grants protect status, ownership,
  // university, member counts, and review fields. RLS rechecks admin membership.
  const { data, error } = await supabase.from("communities")
    .update({ name: values.name, description: values.description, category: values.category,
      tags: parseTags(values.tags), icon: values.icon, color: values.color })
    .eq("id", communityId)
    .eq("status", "approved")
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") return fail("A community with this name already exists.");
    if (error.code === "23503") return fail("Please choose a valid category.");
    return fail("Couldn't save your changes. Check your admin access and try again.");
  }
  if (!data) return fail("Community not found, or you no longer have permission to edit it.");

  revalidatePath("/");
  revalidatePath("/communities");
  revalidatePath(`/communities/${communityId}`);
  revalidatePath(`/communities/${communityId}/settings`);
  revalidatePath("/profile");
  return { saved: true, values };
}
