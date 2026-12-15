"use client";

import { useActionState, useState } from "react";
import { updateProfile, type ProfileFormState } from "@/app/actions/profile";
import { Field, FormError, SubmitButton } from "@/app/components/AuthCard";
import type { Profile } from "@/lib/profile";

export default function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(
    updateProfile,
    {},
  );

  const [fullName, setFullName] = useState(profile.full_name);
  const [department, setDepartment] = useState(profile.department ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const saved = state.saved && fullName.trim() === profile.full_name
    && department.trim() === (profile.department ?? "") && bio.trim() === (profile.bio ?? "");

  return (
    <form action={action} className="space-y-4">
      <Field
        label="Full name"
        name="fullName"
        required
        maxLength={100}
        value={fullName} disabled={pending} onChange={(event) => setFullName(event.target.value)}
      />
      <Field
        label="Department / program"
        name="department"
        maxLength={100}
        placeholder="e.g. Computer Engineering"
        value={department} disabled={pending} onChange={(event) => setDepartment(event.target.value)}
      />
      <label className="block">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Bio</span>
        <textarea
          name="bio"
          rows={4}
          maxLength={500}
          value={bio} disabled={pending} onChange={(event) => setBio(event.target.value)}
          placeholder="A few words about yourself"
          className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/50 px-3.5 py-2.5 outline-none transition focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15"
        />
      </label>
      <FormError message={state.error} />
      {saved && !pending && (
        <p role="status" className="rounded-xl bg-green-50 dark:bg-green-950 px-3.5 py-2.5 text-sm text-green-700 dark:text-green-300">
          Profile saved.
        </p>
      )}
      <SubmitButton pending={pending}>Save profile</SubmitButton>
    </form>
  );
}
