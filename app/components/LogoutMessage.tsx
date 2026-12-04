"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { AUTH_COPY, RESET_IDENTITY_COPY } from "../../lib/copy";
import StateMessage from "./StateMessage";

// Same key as LabForm: the judge code is UI state tied to the session.
const JUDGE_CODE_KEY = "fc-judge-code";

// Confirmation shown on the home page after logging out (`/?bye=1`,
// Phase 7 requirement 4.2). Also forgets the remembered judge code. The home
// page stays static because only this component reads the query string.
export default function LogoutMessage() {
  const param = useSearchParams().get("bye");
  const reset = param === "reset";
  const bye = param === "1" || reset;

  useEffect(() => {
    if (!bye) return;
    try {
      window.sessionStorage.removeItem(JUDGE_CODE_KEY);
    } catch {
      // Storage unavailable: nothing to clear.
    }
  }, [bye]);

  if (!bye) return null;
  return (
    <div role="status">
      <StateMessage
        icon={reset ? RESET_IDENTITY_COPY.doneIcon : AUTH_COPY.byeIcon}
        title={reset ? RESET_IDENTITY_COPY.doneTitle : AUTH_COPY.byeTitle}
      >
        <p>{reset ? RESET_IDENTITY_COPY.doneBody : AUTH_COPY.byeBody}</p>
      </StateMessage>
    </div>
  );
}
