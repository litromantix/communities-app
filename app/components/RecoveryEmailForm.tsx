"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { requestPasswordReset, resendVerification, type RecoveryState } from "@/app/actions/account-recovery";
import { Field, FormError } from "./AuthCard";

export default function RecoveryEmailForm({ mode, initialError }: {
  mode: "recovery" | "verification";
  initialError?: string;
}) {
  const [email, setEmail] = useState("");
  const [cooldown, setCooldown] = useState(false);
  const [state, action, pending] = useActionState<RecoveryState, FormData>(async (previous, data) => {
    const result = await (mode === "recovery" ? requestPasswordReset : resendVerification)(previous, data);
    if (result.sent) setCooldown(true);
    return result;
  }, { error: initialError });
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(false), 60000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  return (
    <form action={action} className="space-y-4">
      <Field label="Bilkent email" name="email" type="email" autoComplete="email" required maxLength={254}
        value={email} disabled={pending} onChange={(event) => setEmail(event.target.value)} placeholder="name@ug.bilkent.edu.tr" />
      <FormError message={state.error} />
      {state.sent && (
        <div role="status" className="space-y-2 rounded-xl bg-emerald-50 dark:bg-emerald-950 p-4 text-sm leading-relaxed text-emerald-800 dark:text-emerald-200">
          <p>{mode === "recovery" ? "If this account is eligible for recovery, a password reset link will arrive shortly." : "If this account still needs verification, a new verification link will arrive shortly."}</p>
          <p>Check your inbox and spam folder. Use the most recent link.</p>
        </div>
      )}
      <button type="submit" disabled={pending || cooldown} className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50">
        {pending ? "Requesting email..." : cooldown ? "Please wait before resending" : mode === "recovery" ? "Send password reset link" : "Resend verification email"}
      </button>
      {cooldown && <p className="text-sm text-slate-500 dark:text-slate-400">You can request another email in about a minute.</p>}
      <p className="text-center text-sm text-slate-500 dark:text-slate-400"><Link href="/login" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">Back to log in</Link></p>
      {mode === "verification" && <p className="text-center text-sm text-slate-500 dark:text-slate-400">Already verified? You can log in directly.</p>}
    </form>
  );
}
