// Types and helpers safe to use from both server and client components.

export type CommunityStatus = "pending" | "approved" | "rejected" | "suspended";

export type Category = {
  slug: string;
  name: string;
  emoji: string;
};

export type Community = {
  id: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  icon: string;
  color: string;
  status: CommunityStatus;
  created_by: string;
  member_count: number;
  rejection_reason: string | null;
  created_at: string;
};

// Banner gradients by colour key. Written out in full so Tailwind picks them up.
export const COMMUNITY_COLORS: Record<string, string> = {
  indigo: "from-indigo-500 to-sky-400",
  emerald: "from-emerald-500 to-teal-400",
  rose: "from-rose-500 to-orange-400",
  amber: "from-amber-500 to-yellow-400",
  violet: "from-violet-500 to-fuchsia-400",
  slate: "from-slate-700 to-slate-500",
};

export function gradientFor(color: string) {
  return COMMUNITY_COLORS[color] ?? COMMUNITY_COLORS.indigo;
}

export const MAX_TAGS = 5;

// "Chess, Board games , chess" -> ["chess", "board games"]
export function parseTags(input: string) {
  const tags = input
    .split(",")
    .map((t) => t.trim().toLowerCase().replace(/\s+/g, " "))
    .filter((t) => t.length > 0 && t.length <= 24);
  return [...new Set(tags)];
}

export type CommunityRole = "admin" | "member";

export type Member = {
  role: CommunityRole;
  joined_at: string;
  profile: { id: string; full_name: string; department: string | null } | null;
};
