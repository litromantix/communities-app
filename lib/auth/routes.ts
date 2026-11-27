// Pages that can be viewed without signing in. Everything else requires a
// verified account (Supabase only issues sessions after email confirmation).
const PUBLIC_PATHS = ["/", "/login", "/signup", "/forgot-password", "/reset-password", "/resend-verification", "/rules", "/privacy", "/support", "/install"];
const PUBLIC_PREFIXES = ["/auth/"];

export function isPublicPath(pathname: string) {
  return (
    PUBLIC_PATHS.includes(pathname) ||
    PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}

export function isAuthPage(pathname: string) {
  return pathname === "/login" || pathname === "/signup";
}

// Only allow redirects to paths on this site, to avoid open redirects.
export function safeNextPath(next: string | null | undefined) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  try {
    const decoded = decodeURIComponent(next);
    if (decoded.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(decoded)) return "/";
  } catch { return "/"; }
  return next;
}
