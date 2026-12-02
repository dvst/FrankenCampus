"use client";

import StateMessage from "./components/StateMessage";

// Route error boundary. Next.js 16 passes `retry` (re-fetch and re-render).
export default function RouteError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <StateMessage icon="🪦" title="The graveyard is unreachable" tone="danger" alert>
      <p>We could not load this page. Check your connection and try again.</p>
      <button
        type="button"
        onClick={() => retry()}
        style={{
          padding: "0.4rem 0.8rem",
          border: "1px solid var(--accent)",
          borderRadius: 999,
          background: "var(--accent)",
          color: "var(--on-accent)",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        Retry
      </button>
    </StateMessage>
  );
}
