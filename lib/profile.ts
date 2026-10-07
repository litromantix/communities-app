import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  full_name: string;
  department: string | null;
  bio: string | null;
  avatar_url: string | null;
  university: { name: string } | null;
};

// The signed-in user's profile, or null when signed out.
export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, department, bio, avatar_url, university:universities(name)")
    .eq("id", userId)
    .single();

  return (data as Profile | null) ?? null;
}
