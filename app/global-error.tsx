"use client";

// This fallback also works when the root layout or account lookup fails.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f8fafc", color: "#0f172a", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 560, margin: "15vh auto", padding: 24 }}>
          <p style={{ color: "#4f46e5", fontWeight: 600 }}>Bilkent Comms</p>
          <h1>We couldn&apos;t load the app</h1>
          <p style={{ color: "#475569", lineHeight: 1.6 }}>There may be a temporary connection problem. Please try again in a moment.</p>
          <button onClick={() => retry()} style={{ border: 0, borderRadius: 12, padding: "14px 22px", background: "#4f46e5", color: "white", font: "inherit", cursor: "pointer" }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
