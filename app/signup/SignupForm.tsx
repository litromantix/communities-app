"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signup, type AuthFormState } from "@/app/actions/auth";
import { Field, FormError, SubmitButton } from "@/app/components/AuthCard";

export default function SignupForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    signup,
    {},
  );

  if (state.sentTo) {
    return (
      <div className="space-y-3 text-sm">
        <p>
          We sent a verification link to <strong>{state.sentTo}</strong>.
          Click it to activate your account.
        </p>
        <p className="text-slate-500 dark:text-slate-400">
          Can&apos;t find it? Check your spam or junk folder.
        </p>
        <p><Link href="/resend-verification" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">Request another verification link</Link></p>
        <p><Link href="/login" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">Back to log in</Link></p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <Field
        label="Full name"
        name="fullName"
        autoComplete="name"
        required
        maxLength={100}
        defaultValue={state.values?.fullName}
      />
      <Field
        label="Bilkent email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="name@ug.bilkent.edu.tr"
        required
        defaultValue={state.values?.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <FormError message={state.error} />
      <SubmitButton pending={pending}>Create account</SubmitButton>
      {/* <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">Please read our <Link href="/rules" className="font-medium text-indigo-600 dark:text-indigo-400 underline underline-offset-4">community rules</Link> and <Link href="/privacy" className="font-medium text-indigo-600 dark:text-indigo-400 underline underline-offset-4">privacy information</Link> before joining.</p> */}
      <p className="text-center text-sm text-slate-500 dark:text-slate-400">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
