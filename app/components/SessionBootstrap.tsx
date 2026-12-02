"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

// Module-level guard so React strict-mode double effects (and remounts)
// never create two anonymous users.
let bootstrap: Promise<void> | null = null;

async function ensureSession(): Promise<void> {
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  if (data.session) return;
  const { error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.error("Anonymous sign-in failed:", error.message);
    bootstrap = null; // allow a retry on next mount
  }
}

// Resolves once a session exists (or sign-in failed). Shared with the lab form
// so it never races the layout bootstrap or creates a second anonymous user.
export function sessionReady(): Promise<void> {
  bootstrap ??= ensureSession().catch((err) => {
    console.error("Session bootstrap failed:", err);
    bootstrap = null;
  });
  return bootstrap;
}

// Creates an anonymous Supabase session on first load. The browser client
// persists the session, so reloads reuse it. Renders nothing.
export default function SessionBootstrap() {
  useEffect(() => {
    void sessionReady();
  }, []);

  return null;
}
