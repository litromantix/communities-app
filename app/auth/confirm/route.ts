import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/routes";

// Target of the link in the verification email. Signs the user in and sends
// them on, or back to the login page if the link is invalid or expired.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));
  let recovery = type === "recovery";
  let ok = false;
  try {
    const supabase = await createClient();
    if (tokenHash && (type === "email" || type === "signup" || type === "recovery")) {
      // Token hashes work across devices with the documented email templates.
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      ok = !error;
    } else if (!tokenHash && code && (!type || ["email", "signup", "recovery"].includes(type))) {
      // Default PKCE links require the browser that requested the email.
      const flowId = searchParams.get("sb_flow_id");
      const { data, error } = flowId
        ? await supabase.auth.exchangeCodeForSession(code, { flowId })
        : await supabase.auth.exchangeCodeForSession(code);
      ok = !error;
      // Some SDK versions return this runtime metadata without declaring it
      // in AuthTokenResponse. The explicit recovery callback also works without it.
      recovery = recovery || ("redirectType" in data && data.redirectType === "recovery");
    }
  } catch {
    ok = false;
    // Do not echo provider errors or token-bearing URLs into the UI or logs.
  }

  const destination = ok
    ? new URL(recovery ? "/reset-password" : next, origin)
    : new URL(recovery ? "/forgot-password?error=recovery" : "/resend-verification?error=verification", origin);
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
