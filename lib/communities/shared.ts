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
  suspension_reason: string | null;
  suspended_at: string | null;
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

export type AdminTransferCandidate = {
  id: string;
  full_name: string;
  department: string | null;
};

export type Member = {
  role: CommunityRole;
  joined_at: string;
  profile: { id: string; full_name: string; department: string | null } | null;
};


export type CommunityValues = {
  name: string;
  description: string;
  category: string;
  tags: string;
  icon: string;
  color: string;
};

export function readCommunityValues(formData: FormData): CommunityValues {
  return {
    name: String(formData.get("name") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    category: String(formData.get("category") ?? ""),
    tags: String(formData.get("tags") ?? ""),
    icon: String(formData.get("icon") ?? "").trim(),
    color: String(formData.get("color") ?? ""),
  };
}

export function validateCommunity(values: CommunityValues): string | null {
  if (values.name.length < 3 || values.name.length > 60) return "Name must be between 3 and 60 characters.";
  if (values.description.length < 10 || values.description.length > 1000) return "Description must be between 10 and 1000 characters.";
  if (!values.category) return "Please choose a category.";
  if (values.tags.split(",").some((tag) => tag.trim().replace(/\s+/g, " ").length > 24)) return "Each tag must be 24 characters or fewer.";
  if (parseTags(values.tags).length > MAX_TAGS) return `Use at most ${MAX_TAGS} tags.`;
  if (!values.icon || values.icon.length > 16) return "Please pick an emoji icon.";
  // Checking own properties prevents inherited names such as 'constructor'
  // from passing validation as colour choices.
  if (!Object.hasOwn(COMMUNITY_COLORS, values.color)) return "Please pick a colour.";
  return null;
}
