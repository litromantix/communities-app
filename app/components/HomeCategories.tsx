import Link from "next/link";
import { getCategories } from "@/lib/communities";

export default async function HomeCategories() {
  const categories = await getCategories();
  return <div className="mt-6 flex flex-wrap justify-center gap-2">
    {categories.map(category => <Link key={category.slug}
      href={`/communities?category=${category.slug}`}
      className="rounded-full border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 backdrop-blur transition hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-700 dark:hover:text-indigo-300">
      <span className="mr-1.5">{category.emoji}</span>{category.name}
    </Link>)}
  </div>;
}
