import type { Metadata } from "next";
import AuthCard from "@/app/components/AuthCard";
import RecoveryEmailForm from "@/app/components/RecoveryEmailForm";

export const metadata: Metadata = { title: "Forgot password | Bilkent Comms" };

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const { error } = await searchParams;
  return (
    <AuthCard title="Forgot your password?" subtitle="Enter your university email to request a password reset link.">
      <RecoveryEmailForm mode="recovery" initialError={error === "recovery" ? "That reset link is invalid, expired, or already used. Request a new link below. If you used another browser, open the link in the browser that requested it." : undefined} />
    </AuthCard>
  );
}
