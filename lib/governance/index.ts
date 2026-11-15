import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { RemovalProposal, RemovalReview } from "./shared";

export async function getRemovalProposals(communityId: string): Promise<{ proposals: RemovalProposal[]; serverNow: number; error?: string }> {
  const client = await createClient();
  const { data, error } = await client.rpc("get_removal_proposals", { target_community: communityId });
  if (error) return { proposals: [], serverNow: Date.now(), error: "Community votes are temporarily unavailable. Please try again later." };
  return { proposals: (data as RemovalProposal[] | null) ?? [], serverNow: Date.now() };
}
// Called only after the page/navbar checks platform-admin status. RPC rechecks it.
export const getAdminRemovalReviews = cache(async (): Promise<{ reviews: RemovalReview[]; error?: string }> => {
  const client = await createClient();
  const { data, error } = await client.rpc("get_admin_removal_reviews");
  if (error) return { reviews: [], error: "Member-removal reviews could not be loaded. Please refresh." };
  return { reviews: (data as RemovalReview[] | null) ?? [] };
});
