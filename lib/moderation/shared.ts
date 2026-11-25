export type ModerationDecision = "suspend" | "restore";
export type ModerationEntry = {
  id: string;
  decision: ModerationDecision;
  reason: string;
  performed_at: string;
  actor: { full_name: string } | null;
};
export const MODERATION_PAGE_SIZE = 20;

export function moderationPage(value: unknown): number {
  const number = typeof value === "string" ? Number(value) : 1;
  return Number.isSafeInteger(number) && number >= 1 && number <= 100000 ? number : 1;
}
