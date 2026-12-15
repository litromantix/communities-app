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
      <div data-search-field className="flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 pl-3 shadow-sm sm:pl-5 focus-within:ring-2 focus-within:ring-indigo-500">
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
          className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-slate-400"
        />
        <button
          type="submit"
          className="shrink-0 rounded-xl bg-indigo-600 px-4 py-3 sm:px-5 text-sm font-medium text-white transition hover:bg-indigo-700"
        >
          Search
        </button>
      </div>
    </Form>
  );
}
