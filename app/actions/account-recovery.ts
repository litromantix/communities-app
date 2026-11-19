"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { authSiteOrigin, emailRequestError, MIN_PASSWORD_LENGTH, validEmail } from "@/lib/auth/recovery";

export type RecoveryState = { error?: string; sent?: boolean };

async function requestEmail(mode: "recovery" | "verification", formData: FormData): Promise<RecoveryState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!validEmail(email)) return { error: "Enter a valid email address." };
  const origin = authSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL, (await headers()).get("origin"), process.env.NODE_ENV === "production");
  if (!origin) return { error: "Email links aren't configured yet. Please contact the platform administrator." };
  const client = await createClient();
  try {
    const { error } = mode === "recovery"
      ? await client.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/confirm?type=recovery` })
      : await client.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${origin}/auth/confirm` } });
    const message = emailRequestError(error);
    if (message) return { error: message };
    // Never disclose whether this email exists or has already been verified.
    return { sent: true };
  } catch { return { error: "Couldn't request the email right now. Please try again later." }; }
}

export async function requestPasswordReset(_previous: RecoveryState, formData: FormData): Promise<RecoveryState> {
  return requestEmail("recovery", formData);
}

export async function resendVerification(_previous: RecoveryState, formData: FormData): Promise<RecoveryState> {
  return requestEmail("verification", formData);
}

export async function resetPassword(_previous: RecoveryState, formData: FormData): Promise<RecoveryState> {
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 128) return { error: "Password must be between 8 and 128 characters." };
  if (password !== confirmation) return { error: "The passwords don't match." };
  const client = await createClient();
  // Validate the session with Auth, rather than trusting local session contents.
  const { data, error: userError } = await client.auth.getUser();
  if (userError || !data.user) return { error: "Your reset session has expired. Request a new password reset email." };
  const { error } = await client.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "Choose a password different from your current one." };
    if (error.code === "weak_password") return { error: "Choose a stronger password that meets the account's password requirements." };
    if (["session_not_found", "refresh_token_not_found", "bad_jwt"].includes(error.code ?? "") || error.status === 401) return { error: "Your reset session has expired. Request a new password reset email." };
    return { error: "Couldn't update your password. Please try again." };
  }
  revalidatePath("/", "layout");
  redirect("/profile?passwordUpdated=1");
}
