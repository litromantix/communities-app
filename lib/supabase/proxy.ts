import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthPage, isPublicPath } from "@/lib/auth/routes";
import { SESSION_COOKIE_OPTIONS } from "./session-options";
import { THEME_BOOTSTRAP, THEME_FALLBACK_CSS } from "@/lib/theme";

// Refreshes the Supabase session cookie and redirects signed-out users away
// from pages that require an account.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const authHeaders: Record<string, string> = {};

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: SESSION_COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
          Object.assign(authHeaders, headers ?? {});
        },
      },
    },
  );

  // Don't put code between createServerClient and getClaims: it refreshes the
  // session, and anything in between can cause random logouts.
  const { data, error } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  function redirectWithSession(url: URL) {
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    Object.entries(authHeaders).forEach(([key, value]) => redirect.headers.set(key, value));
    return redirect;
  }

  // A temporary Auth outage is not evidence that the user logged out. Fail
  // closed with a retry page, retaining refreshed cookies rather than sending
  // a returning user to the login form or admitting an unverified session.
  if (error && ((error.status ?? 0) >= 500 || error.status === 429 || error.name === "AuthRetryableFetchError")) {
    const unavailable = new NextResponse(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Try again | Bilkent Comms</title><style>${THEME_FALLBACK_CSS}</style><script>${THEME_BOOTSTRAP}</script></head><body style="margin:0;padding:24px;background:var(--background);color:var(--foreground);font:16px/1.6 system-ui,sans-serif"><main style="max-width:440px;margin:15vh auto"><h1>We couldn't check your sign-in</h1><p>There may be a temporary connection problem. Please try again in a moment.</p><button onclick="location.reload()" style="border:0;border-radius:12px;background:#4f46e5;color:white;padding:14px 20px;font:inherit;cursor:pointer">Try again</button></main></body></html>`,
      { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "Retry-After": "5" } },
    );
    response.cookies.getAll().forEach(cookie => unavailable.cookies.set(cookie));
    Object.entries(authHeaders).forEach(([key,value]) => unavailable.headers.set(key,value));
    return unavailable;
  }

  if (!signedIn && !isPublicPath(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return redirectWithSession(url);
  }

  // Signed-in users have no reason to see the login or signup forms.
  if (signedIn && isAuthPage(request.nextUrl.pathname)) {
    return redirectWithSession(new URL("/", request.url));
  }

  return response;
}
