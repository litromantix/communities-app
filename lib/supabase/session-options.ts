// Keep the existing 400-day retention: returning after 10+ days should still
// allow the SDK to refresh a valid session, even after closing the browser.
// This cannot override cleared cookies, Auth revocation, or hosted session limits.
export const SESSION_COOKIE_OPTIONS = {
  path: "/",
  sameSite: "lax" as const,
  maxAge: 400 * 24 * 60 * 60,
  secure: process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ?? false,
};
