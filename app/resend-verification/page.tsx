import type { Metadata } from "next";
import AuthCard from "@/app/components/AuthCard";
import RecoveryEmailForm from "@/app/components/RecoveryEmailForm";

export const metadata: Metadata = { title: "Verify your email | Bilkent Comms" };

export default async function ResendVerificationPage({ searchParams }: PageProps<"/resend-verification">) {
  const { error } = await searchParams;
  return (
    <AuthCard title="Verify your email" subtitle="Request another verification link for your Bilkent account.">
      <RecoveryEmailForm mode="verification" initialError={error === "verification" ? "That verification link is invalid, expired, or already used. If you already verified your email, try logging in. Otherwise request a new link below." : undefined} />
    </AuthCard>
  );
}
