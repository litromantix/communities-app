import { getNotificationNotice } from "@/app/actions/notifications";
import { getReviewNotice } from "@/app/actions/governance";

export async function GET(request: Request) {
  const json = (value: unknown, status = 200) => Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store", "Vary": "Cookie" },
  });
  const kind = new URL(request.url).searchParams.get("kind");
  if (kind !== "notifications" && kind !== "reviews") return json({ error: "Invalid notice type" }, 400);
  try {
    // These readers perform their own authentication/role checks. Avoid a
    // duplicate profile query here: React request memoization is for renders,
    // not Route Handlers. Proxy also requires sign-in for this endpoint.
    return json(await (kind === "reviews" ? getReviewNotice() : getNotificationNotice()));
  } catch {
    return json({ error: "Notification count unavailable" }, 503);
  }
}
