import type { Metadata } from "next";
import AuthCard from "@/app/components/AuthCard";
import SignupForm from "./SignupForm";

export const metadata: Metadata = { title: "Sign up · Bilkent Comms" };

export default function SignupPage() {
  return (
    <AuthCard
      title="Create your account"
      subtitle="Bilkent Comms is for Bilkent students. Sign up with your university email."
    >
      <SignupForm />
    </AuthCard>
  );
}
