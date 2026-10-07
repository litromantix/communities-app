import type { Metadata } from "next";
import AuthCard from "@/app/components/AuthCard";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Log in · Bilkent Comms" };

const ERRORS: Record<string, string> = {
  verification:
    "That verification link is invalid or has expired. If you already clicked it, try logging in.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;

  return (
    <AuthCard title="Welcome back" subtitle="Log in with your Bilkent email.">
      <LoginForm
        next={typeof next === "string" ? next : undefined}
        initialError={typeof error === "string" ? ERRORS[error] : undefined}
      />
    </AuthCard>
  );
}
