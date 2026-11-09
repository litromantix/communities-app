"use client";

import { useActionState, useState } from "react";
import { createCommunity, type CreateCommunityState } from "@/app/actions/communities";
import { Field, FormError, SubmitButton } from "@/app/components/AuthCard";
import { COMMUNITY_COLORS, MAX_TAGS, type Category } from "@/lib/communities/shared";

const ICONS = [
  "✨", "💻", "⚽", "🏀", "🎮", "🎌", "📚", "🧪", "🎨", "📷",
  "🎵", "🎸", "♟️", "🏃", "🧗", "🍳", "☕", "🌍", "🎬", "🤖",
];

const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15";

export default function CreateCommunityForm({ categories }: { categories: Category[] }) {
  const [state, action, pending] = useActionState<CreateCommunityState, FormData>(
    createCommunity,
    {},
  );
  const [icon, setIcon] = useState(state.values?.icon || ICONS[0]);
  const [color, setColor] = useState(state.values?.color || "indigo");
  const [name, setName] = useState(state.values?.name ?? "");

  return (
    <form action={action} className="space-y-6">
      <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Community details</h2><span className="text-xs font-medium text-slate-500">Live preview</span></div>
      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <div className={`relative h-20 bg-gradient-to-br ${COMMUNITY_COLORS[color]}`}>
          <div className="absolute -bottom-6 left-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-2xl shadow-md ring-4 ring-white">
            {icon}
          </div>
        </div>
        <p className="truncate px-4 pb-4 pt-9 font-semibold">
          {name || <span className="text-slate-400">Your community name</span>}
        </p>
      </div>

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
        <span className="text-sm font-medium text-slate-700">Description</span>
        <textarea
          name="description"
          required
          minLength={10}
          maxLength={1000}
          rows={4}
          defaultValue={state.values?.description}
          placeholder="What is it about? Who should join? What do you do together?"
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className="text-sm font-medium text-slate-700">Category</span>
        <select
          name="category"
          required
          defaultValue={state.values?.category ?? ""}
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
        defaultValue={state.values?.tags}
      />

      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Icon</legend>
        <input type="hidden" name="icon" value={icon} />
        <div className="mt-2 flex flex-wrap gap-2">
          {ICONS.map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIcon(i)}
              aria-pressed={icon === i}
              className={`flex h-11 w-11 items-center justify-center rounded-xl border text-xl transition ${icon === i
                  ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/30"
                  : "border-slate-200 hover:border-slate-300"
                }`}
            >
              {i}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Colour</legend>
        <input type="hidden" name="color" value={color} />
        <div className="mt-2 flex flex-wrap gap-3">
          {Object.entries(COMMUNITY_COLORS).map(([key, gradient]) => (
            <button
              key={key}
              type="button"
              onClick={() => setColor(key)}
              aria-label={key}
              aria-pressed={color === key}
              className={`h-11 w-11 rounded-full bg-gradient-to-br ${gradient} transition ${color === key ? "ring-2 ring-slate-900 ring-offset-2" : "hover:scale-110"
                }`}
            />
          ))}
        </div>
      </fieldset>

      <p className="border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-500">Your community stays private until a platform admin approves it.</p>
      <FormError message={state.error} />
      <SubmitButton pending={pending}>Submit for approval</SubmitButton>
    </form>
  );
}
