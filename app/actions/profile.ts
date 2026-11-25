"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ProfileFormState = { error?: string; saved?: boolean };

export async function updateProfile(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const fullName = String(formData.get("fullName") ?? "").trim();
  const department = String(formData.get("department") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();

  if (!fullName) return { error: "Name can't be empty." };
  if (fullName.length > 100) return { error: "Name is too long." };
  if (department.length > 100) return { error: "Department is too long." };
  if (bio.length > 500) return { error: "Bio must be 500 characters or fewer." };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return { error: "You're signed out. Please log in again." };

  const { data: updated, error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      department: department || null,
      bio: bio || null,
    })
    .eq("id", userId)
    .select("id")
    .maybeSingle();

  if (error || !updated) return { error: "Couldn't save your profile. Please try again." };

  revalidatePath("/", "layout");
  return { saved: true };
}
