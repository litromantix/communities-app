type CommunityCardProps = {
  emoji: string;
  name: string;
  description: string;
  category: string;
  members: number;
  // Tailwind gradient classes for the banner, e.g. "from-violet-500 to-fuchsia-500".
  gradient: string;
};

export default function CommunityCard({
  emoji,
  name,
  description,
  category,
  members,
  gradient,
}: CommunityCardProps) {
  return (
    <article className="group overflow-hidden rounded-3xl border border-slate-200/80 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-200/60">
      <div className={`relative h-24 bg-gradient-to-br ${gradient}`}>
        <div className="absolute -bottom-7 left-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-3xl shadow-md ring-4 ring-white">
          {emoji}
        </div>
      </div>

      <div className="px-5 pb-5 pt-10">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold tracking-tight">{name}</h3>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {category}
          </span>
        </div>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-500">
          {description}
        </p>

        <div className="mt-5 flex items-center justify-between">
          <span className="text-sm text-slate-500">
            <span className="font-semibold text-slate-900">
              {members.toLocaleString("en-US")}
            </span>{" "}
            members
          </span>
          <span className="text-sm font-medium text-indigo-600 opacity-0 transition group-hover:opacity-100">
            View →
          </span>
        </div>
      </div>
    </article>
  );
}
