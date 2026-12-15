"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPassword, type RecoveryState } from "@/app/actions/account-recovery";
import { Field, FormError, SubmitButton } from "@/app/components/AuthCard";

export default function ResetPasswordForm() {
  const [state, action, pending] = useActionState<RecoveryState, FormData>(resetPassword, {});
  return (
    <form action={action} className="space-y-4">
      <fieldset disabled={pending} className="min-w-0 space-y-4 disabled:opacity-60">
        <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
        <Field label="Confirm new password" name="confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
        <p className="text-sm text-slate-500 dark:text-slate-400">Use 8-128 characters. Your account may require additional password strength.</p>
      </fieldset>
      <FormError message={state.error} />
      <SubmitButton pending={pending}>Save new password</SubmitButton>
      <p className="text-sm text-slate-500 dark:text-slate-400">Link expired? <Link href="/forgot-password" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">Request another email</Link></p>
    </form>
  );
}
