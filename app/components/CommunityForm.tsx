"use client";

import { useActionState, useState } from "react";
import { createCommunity, updateCommunity, type CommunityFormState } from "@/app/actions/communities";
import { Field, FormError, SubmitButton } from "@/app/components/AuthCard";
import { COMMUNITY_COLORS, MAX_TAGS, type Category, type Community } from "@/lib/communities/shared";

const ICONS = [
  "✨", "💻", "⚽", "🏀", "🎮", "🎌", "📚", "🧪", "🎨", "📷",
  "🎵", "🎸", "♟️", "🏃", "🧗", "🍳", "☕", "🌍", "🎬", "🤖",
];

const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/50 px-3.5 py-2.5 outline-none transition focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-indigo-500/15";

export default function CommunityForm({ categories, community }: {
  categories: Category[];
  community?: Pick<Community, "id" | "name" | "description" | "category" | "tags" | "icon" | "color">;
}) {
  const [state, action, pending] = useActionState<CommunityFormState, FormData>(
    community ? updateCommunity.bind(null, community.id) : createCommunity,
    {},
  );
  const [icon, setIcon] = useState(community?.icon ?? ICONS[0]);
  const [color, setColor] = useState(community && Object.hasOwn(COMMUNITY_COLORS, community.color) ? community.color : "indigo");
  const [name, setName] = useState(community?.name ?? "");
  const [description, setDescription] = useState(community?.description ?? "");
  const [category, setCategory] = useState(community?.category ?? "");
  const [tags, setTags] = useState(community?.tags.join(", ") ?? "");
  const icons = community?.icon && !ICONS.includes(community.icon) ? [community.icon, ...ICONS] : ICONS;
  const saved = state.saved && state.values?.name === name.trim()
    && state.values.description === description.trim() && state.values.category === category
    && state.values.tags === tags && state.values.icon === icon && state.values.color === color;

  return (
    <form action={action} className="space-y-6">
      <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Community details</h2><span className="text-xs font-medium text-slate-500 dark:text-slate-400">Live preview</span></div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
        <div className={`relative h-20 bg-gradient-to-br ${COMMUNITY_COLORS[color]}`}>
          <div className="absolute -bottom-6 left-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white dark:bg-slate-900 text-2xl shadow-md ring-4 ring-white dark:ring-slate-900">
            {icon}
          </div>
        </div>
        <p className="truncate px-4 pb-4 pt-9 font-semibold">
          {name || <span className="text-slate-400">Your community name</span>}
        </p>
      </div>

      <fieldset disabled={pending || !categories.length} className="min-w-0 space-y-6 disabled:opacity-60">
        <Field
          label="Name"
          name="name"
          required
          minLength={3}
          maxLength={60}
          placeholder="e.g. Friday Football"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Description</span>
          <textarea
            name="description"
            required
            minLength={10}
            maxLength={1000}
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is it about? Who should join? What do you do together?"
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Category</span>
          <select
            name="category"
            required
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className={inputClass}
          >
            <option value="" disabled>
              Choose a category
            </option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.emoji} {c.name}
              </option>
            ))}
          </select>
        </label>

        <Field
          label={`Tags (optional, up to ${MAX_TAGS}, separated by commas)`}
          name="tags"
          placeholder="e.g. football, sports center, weekly"
          value={tags}
          onChange={(event) => setTags(event.target.value)}
        />

        <fieldset>
          <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">Icon</legend>
          <input type="hidden" name="icon" value={icon} />
          <div className="mt-2 flex flex-wrap gap-2">
            {icons.map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIcon(i)}
                aria-label={`Choose ${i} icon`}
                aria-pressed={icon === i}
                className={`flex h-11 w-11 items-center justify-center rounded-xl border text-xl transition ${icon === i
                    ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950 ring-2 ring-indigo-500/30"
                    : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                  }`}
              >
                {i}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">Colour</legend>
          <input type="hidden" name="color" value={color} />
          <div className="mt-2 flex flex-wrap gap-3">
            {Object.entries(COMMUNITY_COLORS).map(([key, gradient]) => (
              <button
                key={key}
                type="button"
                onClick={() => setColor(key)}
                aria-label={key}
                aria-pressed={color === key}
                className={`h-11 w-11 rounded-full bg-gradient-to-br ${gradient} transition ${color === key ? "ring-2 ring-slate-900 dark:ring-slate-100 ring-offset-2 dark:ring-offset-slate-900" : "hover:scale-110"
                  }`}
              />
            ))}
          </div>
        </fieldset>

      </fieldset>
      <p className="border-t border-slate-100 dark:border-slate-800 pt-5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{community ? "Saved changes appear immediately on your community page and in Explore." : "Your community stays private until a platform admin approves it."}</p>
      {!categories.length && <FormError message="Categories couldn't be loaded. Refresh the page before saving." />}
      {saved && !pending && <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-950 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">Community settings saved.</p>}
      <FormError message={state.error} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {categories.length > 0 && <SubmitButton pending={pending}>{community ? "Save changes" : "Submit for approval"}</SubmitButton>}
      </div>
    </form>
  );
}
