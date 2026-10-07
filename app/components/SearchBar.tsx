import Form from "next/form";

export default function SearchBar({
  defaultValue,
  category,
}: {
  defaultValue?: string;
  category?: string;
}) {
  return (
    <Form action="/communities">
      {category && <input type="hidden" name="category" value={category} />}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2 pl-5 shadow-lg shadow-indigo-100/50 focus-within:ring-2 focus-within:ring-indigo-500">
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="h-5 w-5 shrink-0 text-slate-400"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          name="q"
          defaultValue={defaultValue}
          aria-label="Search communities"
          placeholder="Search communities, clubs, courses…"
          className="w-full bg-transparent py-2 text-base outline-none placeholder:text-slate-400"
        />
        <button
          type="submit"
          className="shrink-0 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
        >
          Search
        </button>
      </div>
    </Form>
  );
}
