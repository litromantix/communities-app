"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/routes";
import { authSiteOrigin, MIN_PASSWORD_LENGTH } from "@/lib/auth/recovery";
import {clearCurrentPushDevice} from "@/lib/push/server";

export type AuthFormState = {
  error?: string;
  // Set after a successful signup so the form can show "check your email".
  sentTo?: string;
  // Echoed back so the form keeps what the user typed after an error.
  values?: { fullName?: string; email?: string };
};

export async function signup(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const values = { fullName, email };

  if (!fullName) return { error: "Please enter your name.", values };
  if (fullName.length > 100) return { error: "Name is too long.", values };
  if (!email.includes("@")) return { error: "Please enter a valid email.", values };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      values,
    };
  }

  const supabase = await createClient();

  // The database enforces this too; checking here gives a clearer message.
  const { data: universityId, error: lookupError } = await supabase.rpc(
    "university_for_email",
    { email },
  );
  if (lookupError) {
    return { error: "Something went wrong. Please try again.", values };
  }
  if (!universityId) {
    return {
      error: "Please use your Bilkent email address (e.g. name@ug.bilkent.edu.tr).",
      values,
    };
  }

  const origin = authSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL, (await headers()).get("origin"), process.env.NODE_ENV === "production");
  if (!origin) return { error: "Email links aren't configured yet. Please contact the platform administrator.", values };
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });

  if (error) return { error: error.message, values };
  return { sentTo: email };
}

export async function login(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(String(formData.get("next") ?? ""));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const message =
      error.code === "email_not_confirmed"
        ? "Please verify your email first. Check your inbox for the link."
        : "Incorrect email or password.";
    return { error: message, values: { email } };
  }

  redirect(next);
}

export async function logout() {
  const supabase = await createClient();
  try{await clearCurrentPushDevice();}catch{/* Revoked Auth sessions are also rejected by the delivery worker. */}
  const {error}=await supabase.auth.signOut({ scope: "local" });
  if(error)throw new Error("Couldn't log out. Please try again.");
  redirect("/");
}
