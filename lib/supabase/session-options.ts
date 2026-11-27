// Match Supabase SSR's persistent-cookie lifetime on every client. This is
// browser retention, not permission to bypass Auth revocation/session limits.
export const SESSION_COOKIE_OPTIONS = {
  path: "/",
  sameSite: "lax" as const,
  maxAge: 400 * 24 * 60 * 60,
  secure: process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ?? false,
};
