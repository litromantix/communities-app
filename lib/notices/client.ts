type Notice = { count: number; unavailable: boolean };

async function readNotice(kind: "notifications" | "reviews"): Promise<Notice> {
  // Background reads must not enter Next's sequential Server Action queue,
  // where they would compete with navigation and user-initiated mutations.
  const response = await fetch(`/api/notices?kind=${kind}`, {
    cache: "no-store",
    credentials: "same-origin",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Notification count unavailable");
  }
  return response.json();
}

export const getNotificationNotice = () => readNotice("notifications");
export const getReviewNotice = () => readNotice("reviews");
