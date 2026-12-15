import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@/app/components/AuthCard";
import { createClient } from "@/lib/supabase/server";
import ResetPasswordForm from "./ResetPasswordForm";

export const metadata: Metadata = { title: "Set new password | Bilkent Comms" };

export default async function ResetPasswordPage() {
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    return (
      <AuthCard title="Reset link needed" subtitle="Open a valid password reset link or sign in before changing your password.">
        <div className="space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <p>Your reset session is missing or has expired. Request another email and open its most recent link.</p>
          <Link href="/forgot-password" className="inline-flex rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white">Request a new reset link</Link>
          <p><Link href="/login" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">Back to log in</Link></p>
        </div>
      </AuthCard>
    );
  }
  return <AuthCard title="Set a new password" subtitle="Use a strong password you haven't used on other sites."><ResetPasswordForm /></AuthCard>;
}
