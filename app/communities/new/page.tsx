import type { Metadata } from "next";
import { getCategories } from "@/lib/communities";
import CreateCommunityForm from "./CreateCommunityForm";

export const metadata: Metadata = { title: "Create a community · Bilkent Comms" };

export default async function NewCommunityPage() {
  const categories = await getCategories();

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Create a community</h1>
      <p className="mt-2 text-slate-500">
        Tell students what your community is about. A platform admin reviews
        each request before it becomes visible. Once approved, you&apos;ll be its
        community admin.
      </p>

      <div className="mt-8 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
        <CreateCommunityForm categories={categories} />
      </div>
    </main>
  );
}
