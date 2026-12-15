"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type AuthFormState } from "@/app/actions/auth";
import { Field, FormError, SubmitButton } from "@/app/components/AuthCard";

export default function LoginForm({
  next,
  initialError,
}: {
  next?: string;
  initialError?: string;
}) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    login,
    { error: initialError },
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <Field
        label="Bilkent email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <FormError message={state.error} />
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <Link href="/forgot-password" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">Forgot password?</Link>
        <Link href="/resend-verification" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">Resend verification</Link>
      </div>
      <SubmitButton pending={pending}>Log in</SubmitButton>
      <p className="text-center text-sm text-slate-500 dark:text-slate-400">
        New here?{" "}
        <Link href="/signup" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
