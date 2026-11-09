"use client";

import { useActionState } from "react";
import { updateProfile, type ProfileFormState } from "@/app/actions/profile";
import { Field, FormError, SubmitButton } from "@/app/components/AuthCard";
import type { Profile } from "@/lib/profile";

export default function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(
    updateProfile,
    {},
  );

  return (
    <form action={action} className="space-y-4">
      <Field
        label="Full name"
        name="fullName"
        required
        maxLength={100}
        defaultValue={profile.full_name}
      />
      <Field
        label="Department / program"
        name="department"
        maxLength={100}
        placeholder="e.g. Computer Engineering"
        defaultValue={profile.department ?? ""}
      />
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Bio</span>
        <textarea
          name="bio"
          rows={4}
          maxLength={500}
          defaultValue={profile.bio ?? ""}
          placeholder="A few words about yourself"
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15"
        />
      </label>
      <FormError message={state.error} />
      {state.saved && !pending && (
        <p role="status" className="rounded-xl bg-green-50 px-3.5 py-2.5 text-sm text-green-700">
          Profile saved.
        </p>
      )}
      <SubmitButton pending={pending}>Save profile</SubmitButton>
    </form>
  );
}
