export const MIN_PASSWORD_LENGTH = 8;

export function validEmail(value: string) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// Email destinations use an explicit deployment origin. A local dev origin is
// allowed as a fallback, but an arbitrary incoming Origin is never trusted.
export function authSiteOrigin(configured: string | undefined, requestOrigin: string | null, production: boolean): string | null {
  try {
    const url = new URL(configured || requestOrigin || "");
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    // `next start` is also used locally. Explicit loopback URLs do not need
    // HTTPS, but deployed HTTP origins and missing production config are denied.
    if (configured) return production && url.protocol !== "https:" && !loopback ? null : url.origin;
    if (!production && loopback) return url.origin;
  } catch { /* Missing or invalid deployment configuration. */ }
  return null;
}

export function emailRequestError(error: { code?: string; status?: number } | null): string | null {
  if (!error || ["user_not_found", "email_not_confirmed"].includes(error.code ?? "")) return null;
  if (error.status === 429 || ["over_email_send_rate_limit", "over_request_rate_limit"].includes(error.code ?? "")) {
    return "Too many email requests. Please wait a few minutes before trying again.";
  }
  return "Couldn't request the email right now. Please try again later.";
}
