"use client";
import { useCallback } from "react";
import { claimOnce } from "@/lib/once-per-session";

// Returns claim(): true only the first time it is called in the session.
// Call it from an event handler, not during render or in an effect.
export function useOncePerSession(key: string): () => boolean {
  return useCallback(() => claimOnce(key), [key]);
}
