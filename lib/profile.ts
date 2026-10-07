import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  full_name: string;
  department: string | null;
  bio: string | null;
  avatar_url: string | null;
  university_id: string;
  is_platform_admin: boolean;
  university: { name: string } | null;
};

// The signed-in user's profile, or null when signed out. Cached per request,
// since the navbar and the page both need it.
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return null;

  const { data } = await supabase
    .from("profiles")
    .select(
      "id, full_name, department, bio, avatar_url, university_id, is_platform_admin, university:universities(name)",
    )
    .eq("id", userId)
    .single();

  return (data as Profile | null) ?? null;
});
