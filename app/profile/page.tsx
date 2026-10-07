import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthCard from "@/app/components/AuthCard";
import { getCurrentProfile } from "@/lib/profile";
import ProfileForm from "./ProfileForm";

export const metadata: Metadata = { title: "Your profile · Bilkent Comms" };

export default async function ProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/profile");

  return (
    <AuthCard
      title="Your profile"
      subtitle={`${profile.university?.name ?? ""} · Visible to other signed-in students`}
    >
      <ProfileForm profile={profile} />
    </AuthCard>
  );
}
