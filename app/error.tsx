"use client";
import Link from "next/link";
import StateMessage from "./components/StateMessage";
import { ERROR_COPY } from "@/lib/copy";
// Route error boundary. Next.js 16 passes `retry` (re-fetch and re-render).
// It renders inside the root layout, so the top bar stays (requirement 3.4).
export default function RouteError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <StateMessage icon={ERROR_COPY.icon} title={ERROR_COPY.title} tone="danger" alert>
      <p>{ERROR_COPY.body}</p>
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
        {ERROR_COPY.retry}
      </button>
      <p>
        <Link href="/">{ERROR_COPY.home}</Link>
      </p>
    </StateMessage>
  );
}
