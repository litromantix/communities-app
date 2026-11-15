export type RemovalProposal = {
  id: string; community_id: string; target_id: string; target_name: string;
  proposer_name: string; reason: string; response: string | null;
  expires_at: string; eligible_count: number; yes_count: number | null;
  my_vote: boolean | null; eligible_to_vote: boolean; target_was_admin: boolean;
  status: "voting" | "rejected" | "removed" | "pending_review" | "kept" | "target_left";
  review_note: string | null;
};
export type RemovalReview = RemovalProposal & {
  community_name: string; target_is_admin: boolean;
  candidates: { id: string; full_name: string }[];
};
export const removalThreshold = (eligible: number) => Math.floor(eligible / 2) + 1;
export const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const removalStatus = {
  voting: "Voting", rejected: "Majority not reached", removed: "Member removed",
  pending_review: "Awaiting platform admin decision", kept: "Platform admin kept member",
  target_left: "Closed: member already left",
};
