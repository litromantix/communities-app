"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";
import { COMMUNITY_COLORS, MAX_TAGS, parseTags } from "@/lib/communities/shared";

export type CreateCommunityState = {
  error?: string;
  values?: Record<string, string>;
};

export async function createCommunity(
  _prev: CreateCommunityState,
  formData: FormData,
): Promise<CreateCommunityState> {
  const values = {
    name: String(formData.get("name") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    category: String(formData.get("category") ?? ""),
    tags: String(formData.get("tags") ?? ""),
    icon: String(formData.get("icon") ?? "").trim(),
    color: String(formData.get("color") ?? ""),
  };
  const fail = (error: string) => ({ error, values });

  if (values.name.length < 3 || values.name.length > 60) {
    return fail("Name must be between 3 and 60 characters.");
  }
  if (values.description.length < 10 || values.description.length > 1000) {
    return fail("Description must be between 10 and 1000 characters.");
  }
  if (!values.category) return fail("Please choose a category.");
  const tags = parseTags(values.tags);
  if (tags.length > MAX_TAGS) return fail(`Use at most ${MAX_TAGS} tags.`);
  if (!values.icon || values.icon.length > 16) return fail("Please pick an emoji icon.");
  if (!(values.color in COMMUNITY_COLORS)) return fail("Please pick a colour.");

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
