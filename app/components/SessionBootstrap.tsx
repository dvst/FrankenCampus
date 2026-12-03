"use client";

import { useEffect } from "react";
import { ensureSession } from "@/lib/supabase/ensure-session";

// Warms up an anonymous Supabase session after first paint, when the browser
// is idle, so it never blocks rendering (requirement 1.4). Nothing waits on it:
// voting and creating call ensureSession() themselves. The browser client
// persists the session, so reloads reuse it. Renders nothing.
//
// Author pages are skipped: an author is about to sign in or already is, and
// an anonymous user there would be thrown away.
export default function SessionBootstrap() {
  useEffect(() => {
    if (window.location.pathname.startsWith("/author")) return;
    const run = () => {
      void ensureSession();
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(run, 200);
    return () => window.clearTimeout(timer);
  }, []);

  return null;
}
